import { traderBoy } from "alerts/telegram"
import { InstrumentsState, strategyReturn } from "types"
import { getInterval, IntervalToMinutes } from "utils"

export function HighATR_Strategy(key: string, candlesHistory: InstrumentsState[]): strategyReturn {

  let match: strategyReturn = null



  const [lastHistory, secondHistory, third] = candlesHistory.slice(-3).reverse()

  const minutes = IntervalToMinutes(getInterval(key))

  const priceChange = (lastHistory.k.c - lastHistory.k.o) / lastHistory.k.o


  const threshold = minutes <= 60
    ? .1
    : minutes < 720
      ? .2
      : .25


  try {


    if (
      Math.abs(lastHistory.k.c - lastHistory.k.o) / lastHistory.k.o > .05
      && (secondHistory.k.c - secondHistory.k.o) / secondHistory.k.o <= -threshold
      && (lastHistory.k.o - lastHistory.k.c) * 1 < lastHistory.k.c - lastHistory.k.l
      && secondHistory.ha.c < secondHistory.ha.o &&
      third.ha.c < third.ha.o
    )
      match = { s: `${-threshold}_hybrid`, r: "3,1" }

    if ((secondHistory.k.c - secondHistory.k.o) / secondHistory.k.o < -threshold
      && priceChange > threshold / 4
    )
      match = { s: `${-threshold}_minMax`, r: "3,1" }


    if (priceChange <= -threshold) {

      if (
        (lastHistory.k.o - lastHistory.k.c) * 1 < lastHistory.k.c - lastHistory.k.l
        && secondHistory.ha.c < secondHistory.ha.o &&
        third.ha.c < third.ha.o
      )
        match = { s: `${-threshold}_mina1`, r: "0.3,1" }

    }

    if (
      (Math.abs(priceChange) > secondHistory.inds.atr / secondHistory.k.c * 5 &&
        priceChange <= -threshold / 2)
    ) {

      if (
        (lastHistory.k.o - lastHistory.k.c) * 1 < lastHistory.k.c - lastHistory.k.l
        && secondHistory.ha.c < secondHistory.ha.o &&
        third.ha.c < third.ha.o
      )
        match = { s: `${-threshold}_Amina1_5.2`, r: "0.3,1" }


    }

    if (
      (Math.abs(priceChange) > secondHistory.inds.atr / secondHistory.k.c * 7 &&
        priceChange <= -threshold / 4)
    ) {


      if (
        (lastHistory.k.o - lastHistory.k.c) * 1 < lastHistory.k.c - lastHistory.k.l
        && secondHistory.ha.c < secondHistory.ha.o &&
        third.ha.c < third.ha.o
      )
        match = { s: `${-threshold}_Amina1_7.5.4`, r: "0.3,1" }


    }

    /* //* ----- ! ----- */

    const threshold2 = minutes <= 60
      ? .25
      : minutes < 720
        ? .35
        : .4
    const priceChangeProxy = (lastHistory.k.l - lastHistory.k.o) / lastHistory.k.o


    if (
      priceChangeProxy < -threshold2
      && priceChange <= priceChangeProxy * .4
      // && priceChange >= priceChangeProxy * .7
    )
      match = { s: `${-threshold2}_Pmin`, r: "0.3,1" }


    // * (((((((((((())))))))))))


    return match

  } catch (error) {
    console.log("key", key)
    console.log("caqndle.length", candlesHistory.length)
    console.log("candlesHistory.reverse()[0]", candlesHistory.reverse()[0])
    console.log("candlesHistory.reverse()[1]", candlesHistory.reverse()[1])
    console.error('Error handling HighATR_Strategy:', error);
    traderBoy().send(`
            ${key}
            error Er_Strategy: ${error.toString()}
            `)
    return null

  }
}
