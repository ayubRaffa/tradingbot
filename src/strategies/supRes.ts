import { traderBoy } from "alerts/telegram"
import { InstrumentsState, OHLC, strategyReturn } from "types"
import { getInterval, IntervalToMinutes } from "utils"

export function supRes_Strategy(key: string, candlesHistory: InstrumentsState[]): strategyReturn {

  let match: strategyReturn = null

  try {

    const [lastHistory] = candlesHistory.slice(-1)

    // const minutes = IntervalToMinutes(getInterval(key))


    // const priceChange = (lastHistory.k.c - lastHistory.k.o) / lastHistory.k.o

    const threshold = .005

    const sliceLength = 15

    // const lowSpread = candlesHistory
    //   .slice(-10)
    //   .map((e) => (e.k.h - e.k.c) / e.k.c)
    //   .find((e) => e < .0025)
    // if (!lowSpread)
    //   return null


    const highestLow = candlesHistory.slice(-sliceLength).map(e => e.k.l).sort().reverse()[0]
    const zoneWidthRatio = .005

    if (
      lastHistory.inds.atr / lastHistory.k.o <= threshold
      && candlesHistory.slice(-sliceLength).filter((e) =>
        isCandleInSRZone(e.k, lastHistory.inds.atr, zoneWidthRatio, highestLow).inSupport
      ).length > sliceLength - 2

      && lastHistory.k.c <= highestLow

    )


      match = { s: (threshold).toString(), r: "" }



    return match

  } catch (error) {
    console.error('Error handling Er_Strategy:', error.message);
    traderBoy().send(`
            ${key}
            error Er_Strategy: ${error.toString()}
            `)
    return null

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