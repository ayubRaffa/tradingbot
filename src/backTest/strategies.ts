import { GetBybitKlineHistory } from "trades/bybit/api"
import { assetStore } from "candles_Process"
import { BOT_CONFIG, intervals } from "config"
import { wickNoiseByColor, ZeroTradesAvg } from "regime"
import { InstrumentsState, OHLC, Strategies } from "types"
import { getKey } from "utils"

const { BACK_TEST_INTERVAL } = BOT_CONFIG

async function LowFrames(name: string, symbol: string, History: InstrumentsState[], results: string[]) {

  results.push(`${name}`)

  if (calculateWickToBodyRatio(History.map((e) => e.k).slice(-10)) < 1)
    results.push(`${name}_History-10<1`)

  const lastHistory = History[History.length - 1]

  await GetBybitKlineHistory({
    interval: "1",//intervals[BACK_TEST_INTERVAL].medium,
    symbols: [symbol],
    UnConfirmed: true,
    maxC: 10,
    limit: 50,
    // omitIndicators: true,
    backTest: {
      History,
      end: lastHistory.k.t,
    }
  })
  const MediumFrameState = assetStore.get(getKey(symbol, "1"))
  const [prevMediumFrameCandle, lastMediumFrameCandle] = MediumFrameState.slice(-2)

  // if (lastMediumFrameCandle.ha.c > lastMediumFrameCandle.ha.o
  //   && lastMediumFrameCandle.k.c > lastMediumFrameCandle.k.o)
  //   results.push(`${name}_H4`)

  // if (lastMediumFrameCandle.ha.c < lastMediumFrameCandle.ha.o)
  //   results.push(`${name}_lo`)

  // if (lastMediumFrameCandle.k.c > lastMediumFrameCandle.inds.ma.e.s)
  //   results.push(`${name}_4`)

  // if (lastMediumFrameCandle.k.c < lastMediumFrameCandle.inds.ma.e.s)
  //   results.push(`${name}_j`)



  if (calculateWickToBodyRatio(MediumFrameState.map((e) => e.k).slice(-10)) < 1)
    results.push(`${name}_-10<1`)
  if (calculateWickToBodyRatio(MediumFrameState.map((e) => e.k).slice(-20)) < 1)
    results.push(`${name}_-20<1`)
  if (calculateWickToBodyRatio(MediumFrameState.map((e) => e.k).slice(-5)) < 1)
    results.push(`${name}_-5<1`)
  if (calculateWickToBodyRatio(MediumFrameState.map((e) => e.k).slice(-5)) < .8)
    results.push(`${name}_-5<0.8`)



}


export function calculateWickToBodyRatio(candles: OHLC[]): number {
  let sum = 0;
  let count = 0;

  for (let i = 0; i < candles.length; i++) {
    const { o, h, l, c } = candles[i];

    const body = Math.abs(c - o);
    if (body <= 0) continue;

    const topWick = h - Math.max(o, c);
    const bottomWick = Math.min(o, c) - l;

    const totalWick = topWick + bottomWick;

    sum += totalWick / body;
    count++;
  }

  return count === 0 ? 0 : sum / count;
}
const stableCoins = ["ZECUSDT", "RLUSDUSDT", "USDDUSDT", "USDTBUSDT", "DAIUSDT", "USDCUSDT", "USDEUSDT", "BUSDT", "PYUSDT", "GUSDT", "FDUSDT", "TUSDT", "USTCUSDT"]

export async function StrategiesV2(symbol: string, candlesHistory: InstrumentsState[]): Promise<Strategies["name"][]> {
  const results = []

  if (stableCoins.includes(symbol)) return []
  const threshold = .35
  const [lastHistory, secondHistory] = candlesHistory.slice(-4).reverse()

  try {
    // if (lastHistory.inds.atr / lastHistory.k.c < 0.005
    // ) return []
    // if (ZeroTradesAvg(candlesHistory.slice(-10).map((e) => e.k)) >= 0.2) {
    //   return []
    // }

    const PriceChange = (lastHistory.k.c - lastHistory.k.o) / lastHistory.k.o


    if (
      PriceChange <= -threshold
    )
      results.push("min")


    if (
      !candlesHistory.slice(-50, -1).find((e) => e.k.v * 2 >= lastHistory.k.v)
      && PriceChange <= -threshold

    )
      results.push("min6a")



    if (
      PriceChange <= -threshold
      && (lastHistory.k.o - lastHistory.k.c) * 1 < lastHistory.k.c - lastHistory.k.l
    )
      results.push("min1")


    const priceChangeProxy = (lastHistory.k.l - lastHistory.k.o) / lastHistory.k.o
    // if (priceChange >= threshold
    // ) {
    //   results.push("max")
    // }

    const threshold2  = .5

    if (priceChangeProxy < -threshold2
      && PriceChange <= -threshold2 * .2
    )
      results.push("pmin")


    if (priceChangeProxy < -threshold2
      && !candlesHistory.slice(-50, -1).find((e) => e.k.v * 2 >= lastHistory.k.v)
      && PriceChange <= -threshold2 * .2

    )
      results.push("pmin6a")



    if (priceChangeProxy < -threshold2
      && PriceChange <= -threshold2 * .2
      && (lastHistory.k.o - lastHistory.k.c) * 1 < lastHistory.k.c - lastHistory.k.l
    )
      results.push("pmin1")









    // // if (priceChange <= -threshold
    // // )
    // //   results.push("min")

    // return results

    // const atrPrt = lastHistory.inds.atr / lastHistory.k.c

    // if (atrPrt > threshold || atrPrt < threshold / 5)
    //   return []


    // const sliceLength = 5
    // if (candlesHistory.slice(-sliceLength).find((e) => !e?.inds?.atr)) return []


    // if (lastHistory.inds.atr < threshold)
    //   return []

    // const highestLow = candlesHistory.slice(-sliceLength).map(e => e.k.l).sort().reverse()[0]
    // const lowSpread = candlesHistory.slice(-200).reverse()
    //   .find((e) => {
    //     const c = [e.k.h - e.k.o, e.k.h - e.k.c, e.k.c - e.k.l, e.k.o - e.k.l, Math.abs(e.k.c - e.k.o)]
    //     const cc = c.sort().filter((eee) => eee != 0).shift()
    //     return cc / e.k.c < 0.001
    //   })
    // if (!lowSpread)
    //   return []


    // const zoneWidthRatio = .005

    // if (
    //   // atrPrt <= threshold &&
    //   candlesHistory.slice(-sliceLength).filter((e) =>
    //     // e.k.l >= lastHistory.k.c &&
    //     // (e.k.o - e.k.l) > lastHistory.inds.atr * .2 &&
    //     isCandleInSRZone(e.k, lastHistory.inds.atr, zoneWidthRatio, highestLow).inSupport
    //     // && isCandleInSRZone(e.k, e.inds.atr, .2, lastHistory.k.h).inResistance
    //   ).length > sliceLength - 2

    //   && lastHistory.k.c <= highestLow
    //   // && isCandleInSRZone(lastHistory.k, lastHistory.inds.atr, zoneWidthRatio, lastHistory.k.c).inSupport

    // )
    //   results.push("support")




    // const lowestHigh = candlesHistory.slice(-sliceLength, -1).map(e => e.k.h).sort()[0]
    // const highestHigh = candlesHistory.slice(-sliceLength, -1).map(e => e.k.h).sort().pop()


    // if (priceChange >= threshold
    //   && candlesHistory.slice(-sliceLength, -1).filter((e) =>
    //     // e.k.l >= lastHistory.k.c &&
    //     // (e.k.o - e.k.l) > lastHistory.inds.atr * .2 &&
    //     isCandleInSRZone(e.k, lastHistory.inds.atr, zoneWidthRatio, null, lowestHigh).inResistance
    //     // && isCandleInSRZone(e.k, e.inds.atr, .2, lastHistory.k.h).inResistance
    //   ).length > sliceLength - 2

    //   && lastHistory.k.c > highestHigh + lastHistory.inds.atr * .5

    //   && isCandleInSRZone(lastHistory.k, lastHistory.inds.atr, zoneWidthRatio, null, lastHistory.k.c).inResistance

    // )
    //   results.push("resistance")



    return results

  } catch (error) {

    console.log("🚀 ~ StrategiesV2 ~ lastHistory:", lastHistory)

    console.error('Error handling movingAverageXStrategy:', error);
    return results
  }
}




type ZoneCheckResult = {
  inSupport: boolean;
  inResistance: boolean;
};

export function isCandleInSRZone(
  candle: OHLC,
  atr: number,
  N: number,
  supportLevel?: number | null,
  resistanceLevel?: number | null,
): ZoneCheckResult {
  const zoneWidth = atr * N;

  let inSupport = false;
  let inResistance = false;

  // Support triangle zone:
  // [supportLevel - zoneWidth, supportLevel]
  if (supportLevel) {
    const lowerBound = supportLevel - zoneWidth;
    const upperBound = supportLevel;

    // Check if candle low touches or enters the support zone
    if (
      (candle.l >= lowerBound && candle.l <= upperBound)
      // &&
      // (candle.h > upperBound)
    ) {
      inSupport = true;
    }
  }

  // Resistance triangle zone:
  // [resistanceLevel, resistanceLevel + zoneWidth]
  if (resistanceLevel) {
    const lowerBound = resistanceLevel;
    const upperBound = resistanceLevel + zoneWidth;

    // Check if candle high touches or enters the resistance zone
    if (
      (candle.h >= lowerBound && candle.h <= upperBound) ||
      (candle.l >= lowerBound && candle.l <= upperBound)
    ) {
      inResistance = true;
    }
  }

  return { inSupport, inResistance };
}
