// import { triggerKlineAlert } from "./alert-system";
import { OrderbookResponseV5 } from "bybit-api";
import { traderBoy } from "./alerts/telegram";
import { detectBreakoutSignal, processKlineData } from "./kline-processor";
import logger from "./logger";
import { TradeBuffer } from "./types";
import { restClient } from "./api-client";
import { BOT_CONFIG } from "./config";
import { detectBarrier } from "./orderbook_barrierd";
import { ExecuteTrade } from "./trades/trading";
import { CandleKline } from "./candles_Prossess";
import { publicTradeConf } from "./indicators";




export let triggeredAlerts = 0


export const minAtr = Math.pow(Number(BOT_CONFIG.KLINE_INTERVAL), 0.6) * 0.1



export let breakOutSymbol: { timestamp: number, symbol: string, closePrice: number } = { symbol: '', timestamp: 0, closePrice: 0 }


export async function handleKlineUpdate(data: any) {
  if (!data) return;

  try {

    // Process Kline data
    const symbol = processKlineData(data);
    if (!symbol) return;



    const candlesHistory = CandleKline.get(symbol)

    const [lastHistory, secondHistory] = [...candlesHistory].reverse()

    const atrPercent = (lastHistory.indicators.atr / lastHistory.kline.close) * 100

    // const isAtrSuffisant = atrPercent > minAtr

    const widestBBWInHistory = [...candlesHistory].slice(0, candlesHistory.length - 2).map(e => e?.indicators?.bbw || 0).sort((a, b) => b - a)[0]
    const currentBBW = lastHistory.indicators.bbw
    const isBBWExtreme = currentBBW > widestBBWInHistory


    // Detect breakout signals
    const VolumeBreakOutSignal = detectBreakoutSignal(lastHistory.kline.symbol, atrPercent);

    if (!VolumeBreakOutSignal) return;


    if (lastHistory.indicators.band.upper > VolumeBreakOutSignal.price) return

    const largeWick = lastHistory.kline.high / lastHistory.kline.close >= 3


    breakOutSymbol = { symbol: VolumeBreakOutSignal.symbol, timestamp: VolumeBreakOutSignal.timestamp, closePrice: VolumeBreakOutSignal.price }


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

    const { hasBarrier, totalSize, windowPct, asksInWindowCount, bidsInWindowCount, direction, imbalance: { sizeImbalance, weightedImbalance }, minTotal, reason } = handleOrderBookUpdate(OrderBook.result) || {}


    const lastTrades = handlePublicTradeUpdate(PublicTrade.result.list)
    const { buyRatio, buyersNum, sellersNum } = publicTradeConf(lastTrades) || {}


    const finalDecision = (function () {
      let whyNotGenuine = ""
      if (largeWick)
        whyNotGenuine = whyNotGenuine + 'wick too large -'
      if (buyersNum < 15)
        whyNotGenuine = whyNotGenuine + 'very few buyers -'
      if (lastHistory.indicators.adx < 25)
        whyNotGenuine = whyNotGenuine + 'no trend _'
      if (secondHistory.indicators.adx > 20 && secondHistory.indicators.trend === "short")
        whyNotGenuine = whyNotGenuine + 'trend is bearer -'
      if (!isBBWExtreme)
        whyNotGenuine = whyNotGenuine + 'band is not extremely wide -'
      return whyNotGenuine || "genuine"
    })()



    traderBoy().spikeDetected({
      adx: lastHistory.indicators.adx,
      trend: secondHistory.indicators.trend,
      atr: VolumeBreakOutSignal.atrPercent,
      symbol: VolumeBreakOutSignal.symbol,
      largeWick,
      bbw: `
        last: ${lastHistory.indicators.bbw},
        widest: ${widestBBWInHistory}
       `,
      priceChange: VolumeBreakOutSignal.priceChange,
      buyersNum,
      buyRatio,
      sellersNum,
      imb: `
        $hasBarrier:${hasBarrier},
        direction: ${direction},

        totalSize: ${totalSize},

        asksInWindowCount: ${asksInWindowCount},
        bidsInWindowCount: ${bidsInWindowCount},

        imbalance:
          sizeImbalance: ${sizeImbalance}
          weightedImbalance: ${weightedImbalance},
        minTotal: ${minTotal},

        reason: ${reason}

      `,
      finalDecision
    })

    //todo confidence

    ExecuteTrade(lastHistory.kline)
    // ExecuteTrade(lastHistory.kline)
    if (finalDecision === "genuine") {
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
    const candles = CandleKline.get(d.s).map(e => e.kline)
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
