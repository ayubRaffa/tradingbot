import { traderBoy } from "alerts/telegram"
import { InstrumentsState, strategyReturn } from "types"
import { getInterval, IntervalToMinutes } from "utils"

export function HighATR_Strategy(key: string, candlesHistory: InstrumentsState[]): strategyReturn {

  let match: strategyReturn = null

  try {

    const [lastHistory] = candlesHistory.slice(-1)

    const minutes = IntervalToMinutes(getInterval(key))

    const priceChange = (lastHistory.k.c - lastHistory.k.o) / lastHistory.k.o


    const threshold = minutes < 60
      ? .25
      : minutes < 720
        ? .3
        : .35



    if (priceChange <= -threshold
      && !candlesHistory.slice(-50, -1).find((e) => e.k.v * 2 >= lastHistory.k.v)
    )
      match = { s: `${-threshold}_50-2` }


    if (priceChange <= -threshold
      && (lastHistory.k.o - lastHistory.k.c) * 1 < lastHistory.k.c - lastHistory.k.l)
      match = { s: `${-threshold}_*1` }


    /* //* ----- ! ----- */

    
    const threshold2 = .5
    const priceChangeProxy = (lastHistory.k.l - lastHistory.k.o) / lastHistory.k.o

    if (priceChangeProxy < -threshold2
      && priceChange <= -threshold2 * .2

    )
      match = { s: `${-threshold2}_Proxy` }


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
