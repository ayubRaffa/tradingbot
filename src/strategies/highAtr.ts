import { traderBoy } from "alerts/telegram"
import { InstrumentsState, strategyReturn } from "types"

export function HighATR_Strategy(key: string, candleHistory: InstrumentsState[]): strategyReturn {

  const [lastHistory, secondHistory] = candleHistory.slice(-2).reverse()
  try {


    const { c, o } = lastHistory.k


    if (
      secondHistory.inds.atr / secondHistory.k.c > .001 &&
      (c - o) < -secondHistory.inds.atr * 10)
      return { s: `atr_${10}`, r: ".5,1" }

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
