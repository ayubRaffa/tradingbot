// import { triggerKlineAlert } from "./alert-system";
import { AnalyzeKline } from "./kline_processor";
import { getKey, IntervalToMinutes, isTimeFrameClosed, resetTimeout } from "./utils";
import { restClient as bybitRestClient } from "./trades/bybit/api";
import { restClient as BinanceRestClient } from "./trades/binance/api";
import { traderBoy } from "./alerts/telegram";
import { OHLCT, TradeBuffer, exchanges } from "types";
import { assetStore, updateHistory } from "candles_Process";
import { BOT_CONFIG } from "config";



const is = []

export function processBinanceRawKline(res): { symbol: string, klineData: OHLCT } | null {
  if (!res.k.x) return null

  try {
    const symbol = res.s;
    // const interval = topicParts[1];

    const { k } = res;

    if (!k.c) {
      traderBoy().send(`k missing,${symbol} ${k?.toString()}`)
      return null
    }

    const klineData: OHLCT = {
      t: k.T + 1000,
      o: +k.o,
      h: +k.h,
      l: +k.l,
      c: +k.c,
      v: +k.v,
    };

    return { symbol, klineData }

  } catch (error) {
    console.error('Error processing Kline data:', error);
    return null;
  }
}
function processBybitRawKline(res): { symbol: string, klineData: OHLCT } | null {
  if (!res.data[0].confirm) return null

  try {
    const topicParts = res.topic.split('.');
    const symbol = topicParts[2];
    // const interval = topicParts[1];

    const kline = res.data[0];


    const isClosed = kline.confirm === true || kline.confirm === "true";
    if (!isClosed) return null


    if (!kline.close && !kline[4] || (!kline.high && !kline.h && !kline[2])) {
      traderBoy().send(`kline missing,${symbol} ${kline?.toString()}`)
      return null
    }

    const klineData: OHLCT = {
      t: Number(kline.timestamp || kline.t || kline[0] || 0),
      o: Number(kline.open ?? kline.o ?? kline[1] ?? 0),
      h: Number(kline.high ?? kline.h ?? kline[2] ?? 0),
      l: Number(kline.low ?? kline.l ?? kline[3] ?? 0),
      c: Number(kline.close ?? kline.c ?? kline[4] ?? 0),
      v: Number(kline.volume ?? kline.v ?? kline[5] ?? 0),
      // turnover: kline?.turnover,
    };

    return { symbol, klineData }

  } catch (error) {
    console.error('Error processing Kline data:', error);
    return null;
  }
}

function aggregate(candles: OHLCT[]): OHLCT {
  return {
    t: candles[candles.length - 1].t,
    o: candles[0].o,
    h: Math.max(...candles.map(c => c.h)),
    l: Math.min(...candles.map(c => c.l)),
    c: candles[candles.length - 1].c,
    v: candles.reduce((s, c) => s + c.v, 0),
  };
}
export function onBinanceClosedImCandle(candleImRes) {

  try {
    const candleIm = processBinanceRawKline(candleImRes)

    if (!candleIm) return;

    // Im candle itself
    processCandle(candleIm.symbol, BOT_CONFIG.BASE_INTERVAL.binance, candleIm.klineData)


    // drive higher timeFrames
    for (const tf of BOT_CONFIG.BINANCE_INTERVALS) {
      if (tf === BOT_CONFIG.BASE_INTERVAL.binance) continue;
      const minutes = IntervalToMinutes(tf)
      if (!isTimeFrameClosed(candleIm.klineData.t, minutes)) continue;
      const CandlesCount = minutes / IntervalToMinutes(BOT_CONFIG.BASE_INTERVAL.binance)
      const StoreIm = assetStore.get(getKey(candleIm.symbol, BOT_CONFIG.BASE_INTERVAL.binance))
      if (StoreIm.length < CandlesCount) continue;

      const slice = StoreIm.slice(-CandlesCount);
      const tfCandle = aggregate(slice.map((e) => e.k));

      processCandle(candleIm.symbol, tf, tfCandle)

    }


  } catch (error) {
    console.log("error at onClosed1mCandle", error)
  }
}
export function onBybitClosedImCandle(candleImRes) {

  try {
    const candleIm = processBybitRawKline(candleImRes)

    if (!candleIm) return;

    // Im candle itself
    processCandle(candleIm.symbol, BOT_CONFIG.BASE_INTERVAL.bybit, candleIm.klineData)


    // drive higher timeFrames
    for (const tf of BOT_CONFIG.BYBIT_INTERVALS) {
      if (tf === BOT_CONFIG.BASE_INTERVAL.bybit) continue;
      const minutes = IntervalToMinutes(tf)
      if (!isTimeFrameClosed(candleIm.klineData.t, minutes)) continue;
      const CandlesCount = minutes / IntervalToMinutes(BOT_CONFIG.BASE_INTERVAL.binance)
      const StoreIm = assetStore.get(getKey(candleIm.symbol, BOT_CONFIG.BASE_INTERVAL.bybit))
      if (StoreIm.length < CandlesCount) continue;

      const slice = StoreIm.slice(-CandlesCount);
      const tfCandle = aggregate(slice.map((e) => e.k));

      processCandle(candleIm.symbol, tf, tfCandle)

    }


  } catch (error) {
    console.log("error at onClosed1mCandle", error)
  }
}

export async function processCandle(symbol: string, closedInterval: string, kline: OHLCT) {
  // const closedInterval = processKlineRawData(res)
  // if (!closedInterval) return;
  updateHistory(getKey(symbol, closedInterval), kline)

  if (!is.includes(closedInterval)) is.push(closedInterval)


  resetTimeout((1_000), () => {
    AnalyzeKline(is)
    is.length = 0
  })

}


export async function handleBybitOrderBook(symbol: string,
  // lastPrice: number,
  // windowPct: number,
  // side: "toBuy" | "toSell",
) {

  try {
    const { result } = await bybitRestClient.getOrderbook({ symbol, category: "spot", limit: 200 })

    if (result && result.a && result.b) {
      // convert strings to numbers and store
      const asks = (result.a as [string, string][]).map(([p, s]) => [Number(p), Number(s)] as [number, number]);
      const bids = (result.b as [string, string][]).map(([p, s]) => [Number(p), Number(s)] as [number, number]);

      const spread = asks[0][0] - bids[0][0]
      return spread
      // const orderbook = { bids, asks };
      // const midPrice = lastPrice;
      // // const candles = assetStore.get(getKey(result.s)).map(e => e.kline)
      // // const avgVol = candles.slice(-10).reduce((s, c) => s + c.volume, 0) / 10;

      // const upLimit = midPrice * (1 + windowPct / 100);
      // const downLimit = midPrice * (1 - windowPct / 100);

      // let inWindow: [number, number][]

      // if (side === "toBuy") inWindow = orderbook.asks.filter(l => l[0] > midPrice && l[0] <= upLimit);
      // else if (side === "toSell") inWindow = orderbook.bids.filter(l => l[0] < midPrice && l[0] >= downLimit);

      // const accumulatedSizes = inWindow.reduce((a, c) => a + c[1], 0)

      // //* ----------

      // // upLimit = midPrice * (1 + higherWindowPct / 100);
      // // downLimit = midPrice * (1 - higherWindowPct / 100);

      // // const asksInWindow = orderbook.asks.filter(l => l[0] > midPrice && l[0] <= upLimit);
      // // const bidsInWindow = orderbook.bids.filter(l => l[0] < midPrice && l[0] >= downLimit);

      // // const askWeighted = asksInWindow.reduce((s, l) => s + l[1] * l[0], 0);
      // // const bidWeighted = bidsInWindow.reduce((s, l) => s + l[1] * l[0], 0);

      // // const weightedImbalance = askWeighted + bidWeighted === 0 ? 0 : (bidWeighted - askWeighted) / (askWeighted + bidWeighted);

      // return {
      //   accumulatedSizes,
      //   upLimit,
      //   downLimit,
      //   spread
      // }

    }
  } catch (error) {
    await traderBoy().send(`getMaxPositionSize: ${error?.message ?? error}`);
  }
}
export async function handleBinanceOrderBook(symbol: string,
  // lastPrice: number,
  // windowPct: number,
  // side: "toBuy" | "toSell",
) {

  try {
    const result = await BinanceRestClient.getOrderBook({ symbol, limit: 100 })

    if (result && result.asks && result.bids) {
      // convert strings to numbers and store
      const asks = (result.asks as [string, string][]).map(([p, s]) => [Number(p), Number(s)] as [number, number]);
      const bids = (result.bids as [string, string][]).map(([p, s]) => [Number(p), Number(s)] as [number, number]);

      const spread = asks[0][0] - bids[0][0]
      return spread
      //
      // const orderbook = { bids, asks };
      // const midPrice = lastPrice;
      // // const candles = assetStore.get(getKey(result.s)).map(e => e.kline)
      // // const avgVol = candles.slice(-10).reduce((s, c) => s + c.volume, 0) / 10;

      // const upLimit = midPrice * (1 + windowPct / 100);
      // const downLimit = midPrice * (1 - windowPct / 100);

      // let inWindow: [number, number][]

      // if (side === "toBuy") inWindow = orderbook.asks.filter(l => l[0] > midPrice && l[0] <= upLimit);
      // else if (side === "toSell") inWindow = orderbook.bids.filter(l => l[0] < midPrice && l[0] >= downLimit);

      // const accumulatedSizes = inWindow.reduce((a, c) => a + c[1], 0)

      // //* ----------

      // // upLimit = midPrice * (1 + higherWindowPct / 100);
      // // downLimit = midPrice * (1 - higherWindowPct / 100);

      // // const asksInWindow = orderbook.asks.filter(l => l[0] > midPrice && l[0] <= upLimit);
      // // const bidsInWindow = orderbook.bids.filter(l => l[0] < midPrice && l[0] >= downLimit);

      // // const askWeighted = asksInWindow.reduce((s, l) => s + l[1] * l[0], 0);
      // // const bidWeighted = bidsInWindow.reduce((s, l) => s + l[1] * l[0], 0);

      // // const weightedImbalance = askWeighted + bidWeighted === 0 ? 0 : (bidWeighted - askWeighted) / (askWeighted + bidWeighted);

      // return { accumulatedSizes, upLimit, downLimit, spread }

    }
  } catch (error) {
    await traderBoy().send(`getMaxPositionSize: ${error?.message ?? error}`);
  }
}


export async function handleBybitPublicTrade(symbol: string, window: number = 1) {
  // const trades = msg.data as TradeMsg[] | TradeMsg;
  // const arr = Array.isArray(trades) ? trades : [trades];


  const lastNMinuteTradeBuffer: TradeBuffer[] = []

  const { result } = await bybitRestClient.getPublicTradingHistory({ symbol, category: "spot", limit: 200 })

  const arr = result.list

  for (const t of arr) {


    const size = Number((t).size);
    const price = Number((t).price);
    const side = (t).side === "Buy" ? "Buy" : "Sell";
    const ts = Number((t).time || Date.now());

    // store into rolling buffer for momentum/trade ratio calculations
    if ( /* && sizeBase >= MIN_TRADE_SIZE_BASE */ isFinite(price)) {
      const NMinutesAgo = Date.now() - (window * 60 * 1000);
      if (ts >= NMinutesAgo) {

        lastNMinuteTradeBuffer.push({ price, side, ts, size })
      }

    }
  }
  let buyQuote = 0;
  let sellQuote = 0;
  let buyersNum: number = 0;
  let sellersNum: number = 0;

  for (const t of lastNMinuteTradeBuffer) {
    const q = t.size * t.price;
    if (t.side === "Buy") {
      buyersNum++
      buyQuote += q;
    }
    else {
      sellersNum++
      sellQuote += q;
    }
  }
  const totalQuote = buyQuote + sellQuote;
  const buyRatio = totalQuote > 0 ? buyQuote / totalQuote : 0;

  // const Score = analyzeSpikeNature(lastNMinuteTradeBuffer, openTs)


  return { buyRatio, buyersNum, sellersNum }
  // await sleep(2000)



}


