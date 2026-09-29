import { traderBoy } from "alerts/telegram"
import { InstrumentsState, strategyReturn } from "types"
import { aggregate, getKeySects, IntervalToMinutes } from "utils"


const blackList = ["BTTCUSDT", "MOVEUSDT"]

export function agg_Strategy(key: string, candleHistory: InstrumentsState[]): strategyReturn {

  const [lastHistory, secondHistory, third] = candleHistory.slice(-3).reverse()
  try {

    const { symbol, interval } = getKeySects(key)




    if (blackList.includes(symbol)) return null


    const minutes = IntervalToMinutes(interval)


    if (minutes < 720) return null


    const Ks = candleHistory.map((e) => e.k)

    const { c: lowC, o: lowO } = aggregate(Ks.slice(-5))
    const { c: medC, o: medO, l: medL } = aggregate(Ks.slice(-50, -3))


    if (
      lowO > lowC &&
      !candleHistory.slice(-10, -5)
        .find((e) => e.inds.atr * 4.5 > (lowO - lowC)) &&
      medL > lowC
    )
      return { s: "low-10-4.5", r: "0,0,", p: 3, m: lastHistory }
    if (
      lowO > lowC &&
      !candleHistory.slice(-50, -5)
        .find((e) => e.inds.atr * 3.5 > (lowO - lowC)) &&
      medL > lowC
    )
      return { s: "low-50-3.5", r: "0,0,", p: 3, m: lastHistory }
    if (
      lowO > lowC &&
      !candleHistory.slice(-100, -5)
        .find((e) => e.inds.atr * 2.5 > (lowO - lowC)) &&
      medL > lowC
    )
      return { s: "low-100-2.5", r: "0,0,", p: 3, m: lastHistory }

    return null

  } catch (error) {
    console.log("key", key)
    console.log("candle.length", candleHistory.length)
    console.log("candleHistory.reverse()[0]", candleHistory.reverse()[0])
    console.log("candleHistory.reverse()[1]", candleHistory.reverse()[1])
    console.error('Error handling HighATR_Strategy:', error);
    traderBoy().send(`
            ${key}
            error Er_Strategy: ${error}
            `)
    return null

  }
}
