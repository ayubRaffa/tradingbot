// import { triggerKlineAlert } from "./alert-system";
import { OrderbookResponseV5 } from "bybit-api";
import { traderBoy } from "./alerts/telegram";
import { computeOrderbookImbalance, publicTradeConf } from "./confirmation";
import { detectBreakoutSignal, Indicators, processKlineData } from "./kline-processor";
import logger from "./logger";
import { TradeBuffer } from "./types";
import { restClient } from "./api-client";
import { TRADING_CONFIG } from "./config";




export let triggeredAlerts = 0

type TradeMsg = { T: number; v: string; p: string; S: "Buy" | "Sell"; L?: string; i?: string };

// const symbolsPrices = new Map<string, number>()


export const minAtr = Math.pow(Number(TRADING_CONFIG.KLINE_INTERVAL), 0.6) * 0.1

// Latest executed trade price — used to check price follow-through relative to breakout close
// export let lastTradePrice = 0;


export let breakOutSymbol: { timestamp: number, symbol: string, closePrice: number } = { symbol: '', timestamp: 0, closePrice: 0 }

let investedSymbols:string[] = []

// export function handleTickers(data: any) {
//   const tickerData = Array.isArray(data.data) ? data.data[0] : data.data;
//   if (!tickerData || !tickerData.symbol) return;
//   symbolsPrices.set(tickerData.symbol, Number(tickerData.lastPrice))
// }


export async function handleKlineUpdate(data: any) {
  if (!data) return;

  try {

    // Process Kline data
    const klineData = processKlineData(data);
    if (!klineData) return;

    // const SymbolKlinesHistory = klinesHistory.get(klineData.symbol)
    const SymbolIndicatorsHistory = Indicators.get(klineData.symbol)


    // const bollingerSignal = getCombinedSignal(SymbolKlinesHistory, SymbolIndicatorsHistory);




    const [lastHistory, beforeLastHistory, thirdHistory] = SymbolIndicatorsHistory.slice().reverse()

    const atrPercent = (lastHistory.atr / klineData.close) * 100

    const isAtrSuffisant = atrPercent > minAtr

    const adxChange = lastHistory.adx - thirdHistory.adx



    // if (bollingerSignal && isAtrSuffisant && bollingerSignal.rsi < TRADING_CONFIG.RSI_OVERSOLD) {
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


    // adx ||= computeADX(SymbolKlinesHistory, TRADING_CONFIG.CHANNEL_LOOKBACK - 1);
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

    const { askQ, bidQ, imb } = handleOrderBookUpdate(OrderBook.result) || {}


    const lastTrades = handlePublicTradeUpdate(PublicTrade.result.list)
    const { buyRatio, buyersNum, sellersNum } = publicTradeConf(lastTrades) || {}


    const finalDecision = isAtrSuffisant
      && !largeWick
      && buyersNum > 15
      && lastHistory.adx > 25
      && thirdHistory.bbw < 0.05
      ? 'genuine' : 'fake'


    traderBoy().spikeDetected({
      adx: lastHistory.adx,
      atr: VolumeBreakOutSignal.atrPercent,
      symbol: VolumeBreakOutSignal.symbol,
      largeWick,
      bbw: thirdHistory.bbw,
      priceChange: VolumeBreakOutSignal.priceChange,
      buyersNum,
      buyRatio,
      sellersNum,
      imb: `bidQ:${bidQ}, askQ:${askQ}, imb:${imb}`,
      finalDecision
    })

    if(finalDecision === "genuine"){

      //td
    }
    // // start confirmation window
    // if (!inConfirm)
    //   startConfirmation(signal.symbol)



    // Check if we should trigger an alert
    // if (checkKlineAlert(klineData.symbol, signal, Date.now())) {
    //   // Determine breakout type
    //   let breakoutType: 'volume' | 'price' | 'combined' = 'price';
    //   if (signal.volumeRatio > TRADING_CONFIG.VOLUME_SPIKE_THRESHOLD) {
    //     breakoutType = signal.priceChange > TRADING_CONFIG.PRICE_BREAKOUT_THRESHOLD ?
    //       'combined' : 'volume';
    //   }

    //   createKlineAlert(klineData.symbol, signal, breakoutType);
    //   triggerKlineAlert(signal, breakoutType);
    // }
    // createKlineAlert(klineData.symbol, signal, "volume");
    // triggerKlineAlert(signal, "volume");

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
  // const trades: TradeMsg[] = msg || [];
  // for (const t of trades) {
  // Update lastTradePrice so we can check price follow-through later
  // lastTradePrice = Number(t.p);

  //   // Only aggregate tape during the confirmation window (we don't need all-time accumulation)
  //   if (inConfirm) {
  //     const size = Number(t.v);
  //     if (t.S === "Buy") buyVolWindow += size; // buyer aggression: market buys (demand)
  //     else sellVolWindow += size;              // seller aggression: market sells (supply)
  //   }
  // }
}

/** how many top orderbook levels to use when summing depth */
const IMB_TOP_LEVELS = 150;
/** how far around mid price we consider for imbalance (±pct) */
const IMB_PCT = 0.01; // ±1%
export function handleOrderBookUpdate(d: OrderbookResponseV5) {
  // const d: OrderbookResponseV5 = Array.isArray(msg.data) ? msg.data[0] : msg.data;
  if (d && d.a && d.b) {
    const lastPrice = breakOutSymbol.closePrice
    if (!lastPrice) return
    // convert strings to numbers and store
    const asks = (d.a as [string, string][]).map(([p, s]) => [Number(p), Number(s)] as [number, number]);
    const bids = (d.b as [string, string][]).map(([p, s]) => [Number(p), Number(s)] as [number, number]);


    // if confirming, update last snapshot for later assessment
    return computeOrderbookImbalance({ bids, asks }, lastPrice, IMB_PCT, IMB_TOP_LEVELS);


  }
  // const d = msg;
  // if (!d || !d.a || !d.b) return; // be defensive: require both sides to be present

  // // Sum sizes for top N levels (e.g., top 50) to get a compact liquidity metric.
  // const aSum = sumDepth(d.a as OrderBookEntry[]); // total visible asks
  // const bSum = sumDepth(d.b as OrderBookEntry[]); // total visible bids

  // // During the confirmation window we take the first snapshot (to compute delta) and keep updating the last snapshot
  // if (inConfirm) {
  //   if (!haveFirstOB) {
  //     // capture the starting liquidity snapshot for the window
  //     firstAskSum = aSum;
  //     firstBidSum = bSum;
  //     haveFirstOB = true;
  //   }
  //   // continually update the last snapshot so finalizeDecision can compute deltas
  //   lastAskSum = aSum;
  //   lastBidSum = bSum;
  // }
}
