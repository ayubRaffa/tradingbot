import { traderBoy } from "alerts/telegram"
import { InstrumentsState, strategyReturn } from "types"
import { getInterval, IntervalToMinutes } from "utils"

export function HighATR_Strategy(key: string, candleHistory: InstrumentsState[]): strategyReturn {

  const [lastHistory, secondHistory, third] = candleHistory.slice(-3).reverse()
  try {

    const minutes = IntervalToMinutes(getInterval(key))

    const threshold =
      minutes <= 60
        ? .16
        : minutes <= 360
          ? .21
          : .27

    const priceChange = (lastHistory.k.c - lastHistory.k.o) / lastHistory.k.o


    if (
      priceChange < -threshold / 5 &&
      !candleHistory.slice(-150, -1).find((e) => priceChange > -(Math.abs(e.k.c - e.k.o) / e.k.o) * 5)
    )
      return { s: `${-threshold/5}_Drp-5`, r: "0.25,1" }


    if (
      priceChange < -threshold
      && !candleHistory.slice(-15, -3).find((e) => Math.abs(e.k.h - e.k.o) / e.k.o > threshold / 2)
      && !candleHistory.slice(-15, -3).find((e) => Math.abs(e.k.l - e.k.o) / e.k.o > threshold / 2)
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
      && candleHistory.slice(-3, -1).find((e) => (e.k.c - e.k.o) / e.k.o < -threshold)
    )
      return { s: `${-threshold}_minMax`, r: "3,1" }



    // const priceChangeMax = (lastHistory.k.c - Math.max(secondHistory.k.o, lastHistory.k.o)) / Math.max(secondHistory.k.o, lastHistory.k.o)



    if (
      priceChange <= -threshold
      && (lastHistory.k.o - lastHistory.k.c) * 1 < lastHistory.k.c - lastHistory.k.l
      && secondHistory.ha.c < secondHistory.ha.o &&
      third.ha.c < third.ha.o
    )
      return { s: `${-threshold}_mina1`, r: "0.3,1" }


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


    const threshold2 = minutes <= 60
      ? .25
      : minutes < 720
        ? .3
        : .35

    const priceChangeProxy = (lastHistory.k.l - lastHistory.k.o) / lastHistory.k.o


    if (
      priceChangeProxy < -threshold2
      && priceChange <= priceChangeProxy * .4
      // && priceChange >= priceChangeProxy * .7
    )
      return { s: `${-threshold2}_Pmin`, r: "0.3,1" }

    return null

  } catch (error) {
    console.log("key", key)
    console.log("caqndle.length", candleHistory.length)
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
