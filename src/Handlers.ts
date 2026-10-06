// import { triggerKlineAlert } from "./alert-system";
import { AnalyzeKline } from "./kline_processor";
import { aggregate, createKey, IntervalToMinutes, isTimeFrameClosed, resetTimeout } from "./utils";
import { traderBoy } from "./alerts/telegram";
import { OHLCT } from "types";
import { assetStore, updateHistory } from "candles_Process";
import { BOT_CONFIG } from "config";


const is = []

function processBinanceRawKline(res): { symbol: string, klineData?: OHLCT, } | null {
  if (!res.k.x) return null

  const { k } = res;
  const symbol = res.s;



  try {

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

    // const interval = topicParts[1];

    const topicParts = res.topic.split('.');
    const symbol = topicParts[2];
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
function processMexcRawKline(res): { symbol: string, klineData: OHLCT } | null {


  const klineData: OHLCT = {
    t: Number(res.t),
    o: Number(res.o),
    h: Number(res.h),
    l: Number(res.l),
    c: Number(res.c),
    v: Number(res.v),
    // turnover: kline?.turnover,
  };

  return { symbol: res.s, klineData }

}




export function onBinanceClosedImCandle(candleImRes) {

  try {
    const candleIm = processBinanceRawKline(candleImRes)

    if (!candleIm) return;


    // Im candle itself
    processCandle(candleIm.symbol, "bn", candleIm.klineData, BOT_CONFIG.BINANCE_INTERVALS[0])


    // drive higher timeFrames
    for (const tf of BOT_CONFIG.BINANCE_INTERVALS) {
      if (tf === BOT_CONFIG.BINANCE_INTERVALS[0]) continue;
      const minutes = IntervalToMinutes(tf)
      if (!isTimeFrameClosed(candleIm.klineData.t, minutes)) continue;
      const CandlesCount = minutes / IntervalToMinutes(BOT_CONFIG.BINANCE_INTERVALS[0])
      const StoreIm = assetStore.get(createKey(candleIm.symbol, "bn", BOT_CONFIG.BINANCE_INTERVALS[0]))
      if (StoreIm.length < CandlesCount) continue;

      const slice = StoreIm.slice(-CandlesCount);
      const tfCandle = aggregate(slice.map((e) => e.k));

      processCandle(candleIm.symbol, "mx", tfCandle, tf)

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
    processCandle(candleIm.symbol, "by", candleIm.klineData, BOT_CONFIG.BYBIT_INTERVALS[0])


    // drive higher timeFrames
    for (const tf of BOT_CONFIG.BYBIT_INTERVALS) {
      if (tf === BOT_CONFIG.BYBIT_INTERVALS[0]) continue;
      const minutes = IntervalToMinutes(tf)
      if (!isTimeFrameClosed(candleIm.klineData.t, minutes)) continue;
      const CandlesCount = minutes / IntervalToMinutes(BOT_CONFIG.BYBIT_INTERVALS[0])
      const StoreIm = assetStore.get(createKey(candleIm.symbol, "by", BOT_CONFIG.BYBIT_INTERVALS[0]))
      if (StoreIm.length < CandlesCount) continue;

      const slice = StoreIm.slice(-CandlesCount);
      const tfCandle = aggregate(slice.map((e) => e.k));

      processCandle(candleIm.symbol, "mx", tfCandle, tf)

    }


  } catch (error) {
    console.log("error at onClosed1mCandle", error)
  }
}
export function onMexcClosedImCandle(candleImRes) {

  try {
    const candleIm = processMexcRawKline(candleImRes)

    if (!candleIm) return;

    // Im candle itself
    processCandle(candleIm.symbol, "mx", candleIm.klineData, BOT_CONFIG.Mexc_INTERVALS[0])


    // drive higher timeFrames
    for (const tf of BOT_CONFIG.Mexc_INTERVALS) {
      if (tf === BOT_CONFIG.Mexc_INTERVALS[0]) continue;
      const minutes = IntervalToMinutes(tf)
      if (!isTimeFrameClosed(candleIm.klineData.t, minutes)) continue;
      const CandlesCount = minutes / IntervalToMinutes(BOT_CONFIG.Mexc_INTERVALS[0])
      const StoreIm = assetStore.get(createKey(candleIm.symbol, "mx", BOT_CONFIG.Mexc_INTERVALS[0]))
      if (StoreIm.length < CandlesCount) continue;

      const slice = StoreIm.slice(-CandlesCount);
      const tfCandle = aggregate(slice.map((e) => e.k));

      processCandle(candleIm.symbol, "mx", tfCandle, tf)

    }


  } catch (error) {
    console.log("error at onClosed1mCandle", error)
  }
}
export async function processCandle(symbol: string, exchange: "bn" | "by" | "mx", kline: OHLCT, closedInterval: string) {


  updateHistory(createKey(symbol, exchange, closedInterval), kline)

  if (!is.includes(closedInterval)) is.push(closedInterval)

  resetTimeout((1_000), () => {
    AnalyzeKline(is)
    is.length = 0
  })

}




