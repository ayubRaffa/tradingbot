// import { triggerKlineAlert } from "./alert-system";
import { OrderbookResponseV5 } from "bybit-api";
import { traderBoy } from "./alerts/telegram";
import { computeOrderbookImbalance, publicTradeConf } from "./confirmation";
import { detectBreakoutSignal, Indicators, klinesHistory, processKlineData } from "./kline-processor";
import logger from "./logger";
import { TradeBuffer } from "./types";
import { restClient } from "./api-client";
import { BOT_CONFIG } from "./config";
import { detectBarrier } from "./orderbook_barrierd";
import { ExecuteTrade } from "./trades/order";




export let triggeredAlerts = 0

type TradeMsg = { T: number; v: string; p: string; S: "Buy" | "Sell"; L?: string; i?: string };

// const symbolsPrices = new Map<string, number>()


export const minAtr = Math.pow(Number(BOT_CONFIG.KLINE_INTERVAL), 0.6) * 0.1

// Latest executed trade price — used to check price follow-through relative to breakout close
// export let lastTradePrice = 0;


export let breakOutSymbol: { timestamp: number, symbol: string, closePrice: number } = { symbol: '', timestamp: 0, closePrice: 0 }


export async function handleKlineUpdate(data: any) {
  if (!data) return;

  try {

    // Process Kline data
    const klineData = processKlineData(data);
    if (!klineData) return;

    // const SymbolKlinesHistory = klinesHistory.get(klineData.symbol)
    const SymbolIndicatorsHistory = Indicators.get(klineData.symbol)


    // const bollingerSignal = getCombinedSignal(SymbolKlinesHistory, SymbolIndicatorsHistory);




    const [lastHistory, beforeLastHistory, thirdHistory] = [...SymbolIndicatorsHistory].reverse()

    const atrPercent = (lastHistory.atr / klineData.close) * 100

    const isAtrSuffisant = atrPercent > minAtr

    // const adxChange = lastHistory.adx - thirdHistory.adx



    // if (bollingerSignal && isAtrSuffisant && bollingerSignal.rsi < BOT_CONFIG.RSI_OVERSOLD) {
    //   traderBoy().bollingerAlert({
    //     symbol: klineData.symbol,
    //     adxChange,
    //     atr: atrPercent,
    //     isAtrSuffisant,
    //     trend: lastHistory.trend,
    //     bollingerSignal,
    //     lowerB: bollingerSignal.bollinger.lower
    //   })
    // }

    // if (lastHistory.adx < 20) return


    // Detect breakout signals
    const VolumeBreakOutSignal = detectBreakoutSignal(klineData.symbol);

    if (!VolumeBreakOutSignal) return;


    if (lastHistory.band.upper > VolumeBreakOutSignal.price) return

    const largeWick = klineData.high / klineData.close >= 2


    breakOutSymbol = { symbol: VolumeBreakOutSignal.symbol, timestamp: VolumeBreakOutSignal.timestamp, closePrice: VolumeBreakOutSignal.price }


    // adx ||= computeADX(SymbolKlinesHistory, BOT_CONFIG.CHANNEL_LOOKBACK - 1);
    // trend ||= computeSuperTrendState(SymbolKlinesHistory).trend;

    //first confirmation

    console.log("→ Candidate breakout detected. Starting confirmation window...");


    triggeredAlerts++


    const [OrderBook, PublicTrade] = await Promise.all([
      restClient.getOrderbook({
        symbol: VolumeBreakOutSignal.symbol,
        category: "spot",
        limit: 150
      }),
      restClient.getPublicTradingHistory({
        symbol: VolumeBreakOutSignal.symbol,
        category: "spot",
        limit: 150

      })
    ])

    const { hasBarrier, totalSize, windowPct, asksInWindowCount, bidsInWindowCount, direction, imbalance, minTotal, reason } = handleOrderBookUpdate(OrderBook.result) || {}


    const lastTrades = handlePublicTradeUpdate(PublicTrade.result.list)
    const { buyRatio, buyersNum, sellersNum } = publicTradeConf(lastTrades) || {}


    const finalDecision = isAtrSuffisant
      && !largeWick
      && buyersNum > 15
      && beforeLastHistory.trend === "long"
      && lastHistory.adx > 25
      && thirdHistory.bbw < 0.05
      ? 'genuine' : 'fake'


      
    traderBoy().spikeDetected({
      adx: lastHistory.adx,
      trend: beforeLastHistory.trend,
      atr: VolumeBreakOutSignal.atrPercent,
      symbol: VolumeBreakOutSignal.symbol,
      largeWick,
      bbw: `last: ${lastHistory.bbw}, third: ${thirdHistory.bbw}`,
      priceChange: VolumeBreakOutSignal.priceChange,
      buyersNum,
      buyRatio,
      sellersNum,
      imb: `
$hasBarrier:${hasBarrier},
 totalSize: ${totalSize},
 windowPct: ${windowPct},
 asksInWindowCount: ${asksInWindowCount},
bidsInWindowCount: ${bidsInWindowCount},
direction: ${direction},
imbalance: ${imbalance},
 minTotal: ${minTotal},
reason: ${reason}

      `,
      finalDecision
    })

    if (finalDecision === "genuine") {
      //todo placeOrder
      ExecuteTrade(klineData)
    }


  } catch (error) {
    logger.error('Error processing Kline update:', error);
  }
}

export function handlePublicTradeUpdate(trades) {
  // const trades = msg.data as TradeMsg[] | TradeMsg;
  const arr = Array.isArray(trades) ? trades : [trades];


  let lastNMinuteTradeBuffer: TradeBuffer[] = []

  for (const t of arr) {


    const size = Number((t as any).size);
    const price = Number((t as any).price);
    const side = (t as any).side === "Buy" ? "Buy" : "Sell";
    const ts = Number((t as any).time || Date.now());

    // store into rolling buffer for momentum/trade ratio calculations
    if ( /* && sizeBase >= MIN_TRADE_SIZE_BASE */ isFinite(price)) {
      const OneMinutesAgo = Date.now() - (1 * 60 * 1000);
      if (ts >= OneMinutesAgo) {
        lastNMinuteTradeBuffer.push({ price, side, ts, size })
      }

    }
  }
  return lastNMinuteTradeBuffer
}

/** how many top orderbook levels to use when summing depth */
const IMB_TOP_LEVELS = 100;
/** how far around mid price we consider for imbalance (±pct) */
const IMB_PCT = 0.01; // ±1%
export function handleOrderBookUpdate(d: OrderbookResponseV5) {
  // const d: OrderbookResponseV5 = Array.isArray(msg.data) ? msg.data[0] : msg.data;
  if (d && d.a && d.b) {
    const lastPrice = breakOutSymbol.closePrice
    if (!lastPrice) return
    // convert strings to numbers and store
    // const asks = (d.a as [string, string][]).map(([p, s]) => [Number(p), Number(s)] as [number, number]);
    // const bids = (d.b as [string, string][]).map(([p, s]) => [Number(p), Number(s)] as [number, number]);


    // if confirming, update last snapshot for later assessment

    // return computeOrderbookImbalance({ bids, asks }, lastPrice, IMB_PCT, IMB_TOP_LEVELS);

    const asks = (d.a as [string, string][]).map(([p, s]) => ({ price: Number(p), size: Number(s) }));
    const bids = (d.b as [string, string][]).map(([p, s]) => ({ price: Number(p), size: Number(s) }));
    //
    const orderbook = { bids, asks };
    const midPrice = lastPrice;
    const candles = klinesHistory.get(d.s)
    const avgVol = candles.slice(-20).reduce((s, c) => s + c.volume, 0) / 20;

    const res = detectBarrier(orderbook, candles, midPrice, avgVol, {
      baseWindowPct: 1,
      atrFactor: 1.5,
      bbwFactor: 0.5,
      requireStableOrders: true,
      minOrderAgeMs: 1200,
      imbalanceThreshold: 0.25, // 25% imbalance required to flag barrier
      useWeightedImbalance: true,
      minTotalSizeFactorOfAvgVol: 0.3,
    })
    return res
  }

}
