// import { triggerKlineAlert } from "./alert-system";
import { OrderbookResponseV5 } from "bybit-api";
import nodeMailer from "./alerts/mail";
import { traderBoy } from "./alerts/telegram";
import { subscribeToOrderBook, subscribeToPublicTrade, unsubscribeToOrderBook } from "./api-client";
import { computeOrderbookImbalance, confirmTradeBuffer, lastNMinuteTradeBuffer, OrderbookSnapshots, publicTradeConf, storeRecentTrade } from "./confirmation";
import { ADX_SuperTrendSpikeConfirmation, createKlineAlert, detectBreakoutSignal, processKlineData, updateKlinesHistory } from "./kline-processor";
import logger from "./logger";
import { displayInterval, monitoredSymbols } from "./main";
import { WebsocketClient, RestClientV5 } from 'bybit-api';


type OrderBookEntry = [string, string]; // [price, size]
type TradeMsg = { T: number; v: string; p: string; S: "Buy" | "Sell"; L?: string; i?: string };

const symbolsPrices = new Map<string, number>()


// export let breakoutClose = 0;

// Running accumulators that are active only during the confirmation window.
// They measure executed trade volume where the aggressor was a buyer or a seller.
export let buyVolWindow = 0;
export let sellVolWindow = 0;

// Orderbook-snapshot tracking to compute trend (first snapshot at window start, last snapshot at window end)
export let firstAskSum = 0;
export let firstBidSum = 0;
export let lastAskSum = 0;
export let lastBidSum = 0;
export let haveFirstOB = false; // marks whether we captured the window's initial orderbook snapshot

// Latest executed trade price — used to check price follow-through relative to breakout close
// export let lastTradePrice = 0;


export let breakOutSymbol: { timestamp: number, symbol: string, closePrice: number } = { symbol: '', timestamp: 0, closePrice: 0 }

export function resetWindow() {
  buyVolWindow = 0;
  sellVolWindow = 0;
  haveFirstOB = false;
  firstAskSum = 0;
  firstBidSum = 0;
  lastAskSum = 0;
  lastBidSum = 0;
}

export function handleTickers(data: any) {
  const tickerData = Array.isArray(data.data) ? data.data[0] : data.data;
  if (!tickerData || !tickerData.symbol) return;
  symbolsPrices.set(tickerData.symbol, Number(tickerData.lastPrice))
}


export async function handleKlineUpdate(data: any) {
  if (!data || !data.topic) return;

  try {

    

    // Process Kline data
    const klineData = processKlineData(data);
    // console.log("🚀 ~ handleKlineUpdate ~ klineData:", klineData)
    if (!klineData) return;

    // Only process if we're monitoring this symbol
    if (!monitoredSymbols.includes(klineData.symbol)) return;

    // Detect breakout signals
    const signal = detectBreakoutSignal(klineData.symbol);

    if (!signal) return;


    breakOutSymbol = { symbol: signal.symbol, timestamp: signal.timestamp, closePrice: signal.price }



    //first confirmation
    const { adx, stState } = ADX_SuperTrendSpikeConfirmation(signal.symbol)



    // nodeMailer().then(mail => mail.sendBreakOutAlert(signal.symbol, `
    //   ,
    //    adx : ${SpikeConfirmed?.adx}, stState : ${SpikeConfirmed?.stState},
    //    priceChange:${signal.priceChange},
    //    VolumeSpike:${signal.volumeRatio},
    //    `))



    // nodeMailer().then(mail => mail.sendBreakOutAlert(signal.symbol, "spike was confirmed by adx and supertrend"))


    console.log("→ Candidate breakout detected. Starting confirmation window...");



    console.log(`subscribe to orderbook and publicTrade for ${signal.symbol}`);
    // if (adx < 25) return null


    const restClient = new RestClientV5();


    const [OrderBook, PublicTrade] = await Promise.all([
      restClient.getOrderbook({
        symbol: signal.symbol,
        category: "spot",
        limit: 250

      }),
      restClient.getPublicTradingHistory({
        symbol: signal.symbol,
        category: "spot",
        limit: 250

      })
    ])

    const { askQ, bidQ, imb } = handleOrderBookUpdate(OrderBook.result) || {}


    const lastTrades = handlePublicTradeUpdate(PublicTrade.result.list)
    const { buyRatio, buyersNum, sellersNum } = publicTradeConf(lastTrades) || {}



    // traderBoy().imbalance(d.s, imb, bidQ, askQ)

    traderBoy().spikeDetected({
      adx: adx,
      atr: signal.atrPercent,
      symbol: signal.symbol,
      trend: stState,
      priceChange: signal.priceChange,
      buyersNum,
      buyRatio,
      sellersNum,
      imb,
    })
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

/** min trade size in base units to ignore dust */
const MIN_TRADE_SIZE_BASE = 0.0001;
export function handlePublicTradeUpdate(trades) {
  // const trades = msg.data as TradeMsg[] | TradeMsg;
  const arr = Array.isArray(trades) ? trades : [trades];

  for (const t of arr) {

    // lastNMinuteTradeBuffer.set(t.S, [])

    const size = Number((t as any).size);
    const price = Number((t as any).price);
    const side = (t as any).side === "Buy" ? "Buy" : "Sell";
    const ts = Number((t as any).time || Date.now());
    // lastTradePrice = price;

    // store into rolling buffer for momentum/trade ratio calculations
    if ( /* && sizeBase >= MIN_TRADE_SIZE_BASE */ isFinite(price)) {
      //todo storeRecentTrade(side, sizeBase, price, ts);
      const FiveMinutesAgo = Date.now() - (5 * 60 * 1000);
      if (ts >= FiveMinutesAgo) {
        console.count("third")
        lastNMinuteTradeBuffer.push({ price, side, ts, size })
      }
      // if confirming, also buffer to confirmTradeBuffer
      // if (confirming) {
      //   confirmTradeBuffer.push({ side, sizeBase, price, ts });
      // }
    }
    // traderBoy().reportIssue(JSON.stringify(lastNMinuteTradeBuffer.get(t.S)))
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
const IMB_TOP_LEVELS = 250;
/** how far around mid price we consider for imbalance (±pct) */
const IMB_PCT = 0.01; // ±5%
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


/**
 * sumDepth:
 * - Input: an array of orderbook levels like [["43210.5","0.95"], ...]
 * - Output: total size (number) summed across levels.
 * - Purpose: quick numeric measure of visible liquidity on a side (top N).
 */
function sumDepth(levels: OrderBookEntry[]) {
  return levels.reduce((acc, [, size]) => acc + Number(size), 0);
}