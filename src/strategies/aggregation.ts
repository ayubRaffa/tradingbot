import { traderBoy } from "alerts/telegram"
import { calculateRSI } from "indicators"
import { InstrumentsState, strategyReturn } from "types"
import { aggregate, getKeySections, IntervalToMinutes, sumGroups } from "utils"


const blackList = ["BTTCUSDT", "MOVEUSDT"]

export function agg_Strategy(key: string, candleHistory: InstrumentsState[]): strategyReturn {

  const [lastHistory] = candleHistory.slice(-1)
  try {
    const { symbol, interval } = getKeySections(key)

    if (blackList.includes(symbol)) return null


    const minutes = IntervalToMinutes(interval)

    if (minutes <= 60) return null

    // const Ks = candleHistory.map((e) => e.k)

    // const { c: lowC, o: lowO } = aggregate(Ks.slice(-3))
    // const { /* c: medC, o: medO, */ l: medL } = aggregate(Ks.slice(-50, -3))


    // if (
    //   lowO > lowC &&
    //   !candleHistory.slice(-10, -5)
    //     .find((e) => e.inds.atr * 4.5 > (lowO - lowC)) &&
    //   medL > lowC
    // )
    //   return { s: "low-10-4.5", r: "0,0,", p: 3, m: lastHistory }
    // if (
    //   lowO > lowC &&
    //   !candleHistory.slice(-50, -5)
    //     .find((e) => e.inds.atr * 3.5 > (lowO - lowC)) &&
    //   medL > lowC
    // )
    //   return { s: "low-50-3.5", r: "0,0,", p: 3, m: lastHistory }
    // if (
    //   lowO > lowC &&
    //   !candleHistory.slice(-100, -5)
    //     .find((e) => e.inds.atr * 2.5 > (lowO - lowC)) &&
    //   medL > lowC
    // )
    //   return { s: "low-100-2.5", r: "0,0,", p: 3, m: lastHistory }

    // if (!isHighV(key)) return null
    // console.count(" high vol")



    const multi = Math.max((1440 / 2) / minutes)


    const Ks = candleHistory.map((e) => e.k)


    const { c: lowC, o: lowO } = aggregate(Ks.slice(-3 * multi))
    const { l: medL } = aggregate(Ks.slice(-25 * multi, -3 * multi))


    if (
      lowO > lowC &&
      medL > lowC &&
      !candleHistory
        .slice(-20 * multi, -3 * multi - 1)
        .find((e) => e.inds.atr * f(multi) > (lowO - lowC))
    ) {
      return {
        Strategies: f(multi).toString(),
        ration: "0,0,",
        periods: 3 * multi,
        candle: lastHistory,
        exitStrategy: "sl/tp"
      }
    }


    if (
      lowO > lowC &&
      !candleHistory.slice(-20 * multi, -3 * multi - 1)
        .find((e) => e.inds.atr * 5 > (lowO - lowC))
      &&
      medL > lowC
    ) {
      const sum = sumGroups(Ks, Math.min(18, 2 * multi))
      const rsi = calculateRSI(sum.map((e) => e.c))
      if (rsi < 25) {
        return {
          Strategies: `${f(multi)} + Rsi`,
          ration: "0,0,",
          periods: 3 * multi,
          candle: lastHistory,
          exitStrategy: "sl/tp"
        }
      }
    }


    return null

  } catch (error) {
    console.log("key", key)
    console.log("candle.length", candleHistory.length)
    console.error('Error handling agg_Strategy:', error);
    traderBoy(`
            ${key}
            error agg_Strategy: ${error}
            `)
    return null

  }
}


function f(x) {
  return 4 + 2 * Math.log2(x);
}