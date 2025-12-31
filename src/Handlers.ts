// import { triggerKlineAlert } from "./alert-system";
import { AnalyzeKline } from "./kline_processor";
import { getKey, isTimeFrameClosed, resetTimeout } from "./utils";
import { restClient } from "./api";
import { traderBoy } from "./alerts/telegram";
import { BOT_CONFIG } from "config";
import { OHLCT } from "types";
import { assetStore, updateHistory } from "candles_Process";



const is = []

export function processKlineRawData(res): { symbol: string, klineData: OHLCT } | null {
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
export function onClosed1mCandle(candle1mRes) {
  if (!candle1mRes.data[0].confirm) return;

  try {
    const candle1m = processKlineRawData(candle1mRes);
    if (!candle1m) return;

    // 1m candle itself
    processCandle(candle1m.symbol, "1", candle1m.klineData)


    // drive higher timeFrames
    for (const tf of BOT_CONFIG.KLINE_INTERVALS) {
      if (tf === "1") continue;
      if (!isTimeFrameClosed(candle1m.klineData.t, +tf)) continue;
      const Store1m = assetStore.get(getKey(candle1m.symbol, "1"))
      if (Store1m.length < +tf) continue;

      const slice = Store1m.slice(-tf).map((e) => e.k);
      const tfCandle = aggregate(slice);

      processCandle(candle1m.symbol, tf, tfCandle)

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


export async function handleOrderBook(symbol: string,
  lastPrice: number,
  windowPct: number,
  side: "toBuy" | "toSell",
) {

  try {
    const { result } = await restClient.getOrderbook({ symbol, category: "spot", limit: 200 })

    if (result && result.a && result.b) {
      // convert strings to numbers and store
      const asks = (result.a as [string, string][]).map(([p, s]) => [Number(p), Number(s)] as [number, number]);
      const bids = (result.b as [string, string][]).map(([p, s]) => [Number(p), Number(s)] as [number, number]);

      //
      const orderbook = { bids, asks };
      const midPrice = lastPrice;
      // const candles = assetStore.get(getKey(result.s)).map(e => e.kline)
      // const avgVol = candles.slice(-10).reduce((s, c) => s + c.volume, 0) / 10;

      const upLimit = midPrice * (1 + windowPct / 100);
      const downLimit = midPrice * (1 - windowPct / 100);

      let inWindow: [number, number][]

      if (side === "toBuy") inWindow = orderbook.asks.filter(l => l[0] > midPrice && l[0] <= upLimit);
      else if (side === "toSell") inWindow = orderbook.bids.filter(l => l[0] < midPrice && l[0] >= downLimit);

      const accumulatedSizes = inWindow.reduce((a, c) => a + c[1], 0)

      //* ----------

      // upLimit = midPrice * (1 + higherWindowPct / 100);
      // downLimit = midPrice * (1 - higherWindowPct / 100);

      // const asksInWindow = orderbook.asks.filter(l => l[0] > midPrice && l[0] <= upLimit);
      // const bidsInWindow = orderbook.bids.filter(l => l[0] < midPrice && l[0] >= downLimit);

      // const askWeighted = asksInWindow.reduce((s, l) => s + l[1] * l[0], 0);
      // const bidWeighted = bidsInWindow.reduce((s, l) => s + l[1] * l[0], 0);

      // const weightedImbalance = askWeighted + bidWeighted === 0 ? 0 : (bidWeighted - askWeighted) / (askWeighted + bidWeighted);

      return { accumulatedSizes, upLimit, downLimit }

    }
  } catch (error) {
    await traderBoy().send(`getMaxPositionSize: ${error?.message ?? error}`);
  }
}



