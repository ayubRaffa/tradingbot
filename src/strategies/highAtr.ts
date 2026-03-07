import { traderBoy } from "alerts/telegram"
import { InstrumentsState, strategyReturn } from "types"
import { getInterval, IntervalToMinutes } from "utils"

export function HighATR_Strategy(key: string, candlesHistory: InstrumentsState[]): strategyReturn {

  const [lastHistory, secondHistory, third] = candlesHistory.slice(-3).reverse()
  try {

    const minutes = IntervalToMinutes(getInterval(key))

    const threshold =
      minutes <= 60
        ? .12
        : minutes <= 360
          ? .18
          : .25

    const priceChange = (lastHistory.k.c - lastHistory.k.o) / lastHistory.k.o



    if (
      priceChange < -threshold
      && !candlesHistory.slice(-15, -3).find((e) => Math.abs(e.k.h - e.k.o) / e.k.o > threshold / 2)
      && !candlesHistory.slice(-15, -3).find((e) => Math.abs(e.k.l - e.k.o) / e.k.o > threshold / 2)
    )
      return { s: `${-threshold}_CHOCK-3`, r: "0.2,1" }


    if (
      Math.abs(lastHistory.k.c - lastHistory.k.o) / lastHistory.k.o > .05
      && (secondHistory.k.c - secondHistory.k.o) / secondHistory.k.o <= -threshold
      && (lastHistory.k.o - lastHistory.k.c) * 1 < lastHistory.k.c - lastHistory.k.l
      && secondHistory.ha.c < secondHistory.ha.o &&
      third.ha.c < third.ha.o
    )
      return { s: `${-threshold}_hybrid`, r: "3,1" }

    if (
      priceChange > threshold / 2
      && candlesHistory.slice(-3, -1).find((e) => (e.k.c - e.k.o) / e.k.o < -threshold)
    )
      return { s: `${-threshold}_minMax`, r: "3,1" }



    if (
      priceChange <= -threshold
      && (lastHistory.k.o - lastHistory.k.c) * 1 < lastHistory.k.c - lastHistory.k.l
      && secondHistory.ha.c < secondHistory.ha.o &&
      third.ha.c < third.ha.o
    )
      return { s: `${-threshold}_mina1`, r: "0.3,1" }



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
      return { s: `${-threshold2}_Pmin`, r: "0.3,1" }


    if (
      priceChange <= -threshold / 2
      &&
      Math.abs(priceChange) > secondHistory.inds.atr / secondHistory.k.c * 5
    ) {

      if (
        (lastHistory.k.o - lastHistory.k.c) * 1 < lastHistory.k.c - lastHistory.k.l
        && secondHistory.ha.c < secondHistory.ha.o &&
        third.ha.c < third.ha.o
      )
        return { s: `${-threshold}_Amina1_5.2`, r: "0.3,1" }


    }

    if (
      priceChange <= -threshold / 4
      &&
      Math.abs(priceChange) > secondHistory.inds.atr / secondHistory.k.c * 7
    ) {


      if (
        (lastHistory.k.o - lastHistory.k.c) * 1 < lastHistory.k.c - lastHistory.k.l
        && secondHistory.ha.c < secondHistory.ha.o &&
        third.ha.c < third.ha.o
      )
        return { s: `${-threshold}_Amina1_7.5.4`, r: "0.3,1" }


    }

    return null

  } catch (error) {
    console.log("key", key)
    console.log("caqndle.length", candlesHistory.length)
    console.log("candlesHistory.reverse()[0]", candlesHistory.reverse()[0])
    console.log("candlesHistory.reverse()[1]", candlesHistory.reverse()[1])
    console.error('Error handling HighATR_Strategy:', error);
    traderBoy().send(`
            ${key}
            error Er_Strategy: ${error}
            `)
    return null

  }
}
