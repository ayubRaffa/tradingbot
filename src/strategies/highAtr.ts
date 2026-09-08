import { traderBoy } from "alerts/telegram"
import { BOT_CONFIG } from "config"
import { InstrumentsState, strategyReturn } from "types"
import { aggregate, getKeySects, getSortDirection, getSymbol, IntervalToMinutes } from "utils"


const blackList = ["BTTCUSDT", "MOVEUSDT"]

export function HighATR_Strategy(key: string, candleHistory: InstrumentsState[]): strategyReturn {

  const [lastHistory, secondHistory] = candleHistory.slice(-2).reverse()
  try {

    const { symbol, interval } = getKeySects(key)

    const { c, o } = lastHistory.k

    if (blackList.includes(symbol)) return null


    const minutes = IntervalToMinutes(interval)

    const slice = candleHistory.slice(-200).map((e) => e.k)



    const agg2 = aggregate(slice.slice(-200))
    const agg = aggregate(slice.slice(-40))


    if (

      (agg.c - agg.o) > secondHistory.inds.atr * 8 &&
      (agg2.c - agg2.o) > secondHistory.inds.atr * 12
      && (c - o) > 0// secondHistory.inds.atr

    ) {


      return { s: 'aggregate', r: "5,5,atr", matchingCandle: lastHistory }



    }


    return null


    if ((c - o) / o < -.03 &&
      candleHistory.slice(-3, -1).filter((e, i) => -(lastHistory.k.c - lastHistory.k.o) > 10 * Math.abs(e.k.c - e.k.o)).length >= 2
    )
      return { s: 'filter', r: "1,1", matchingCandle: lastHistory }



    const threshold =
      minutes <= 60
        ? .15
        : minutes <= 240
          ? .22
          : .3




    if (minutes > 300) {
      if (
        !candleHistory.slice(-50, -1).find((e) => Math.abs(e.k.c - e.k.o) * 1.5 > Math.abs(c - o))
        && (c - o) / o < -0.1
      )
        return { s: 'abs', r: ".2,1", matchingCandle: lastHistory }

      if ((c - o) / o < -.2)
        return { s: 'simple', r: ".2,1", matchingCandle: lastHistory }

      if (
        (c - o) < -secondHistory.inds.atr &&
        (c - o) / 0 < -.08 &&
        !candleHistory.slice(-5, -1).find((e) => Math.abs(e.k.c - e.k.o) * 1.5 > -(c - o))
        &&
        getSortDirection(candleHistory.slice(-5).map((e) => e.k.c)) === "descending"
      ) {
        // console.log(symbol)
        return { s: 'getSortDirection', r: ".2,1", matchingCandle: lastHistory }

      }

      if (
        (c - o) / o < -.1 &&
        // (c - o) > -secondHistory.inds.atr &&
        candleHistory.slice(-50, -1).filter((e) => Math.abs(e.k.c) > Math.abs(c)).length > 50 - 2

      )
        return { s: '4s', r: ".2,1", matchingCandle: lastHistory }

      if (
        (c - o) / o < -.1 &&
        candleHistory.slice(-20, -1).filter((e) => Math.abs(e.k.c - e.k.o) < Math.abs(c - o)).length > 20 - 2
      )
        return { s: '1', r: ".2,1", matchingCandle: lastHistory }

    }


    // if (
    //   secondHistory.inds.atr / secondHistory.k.c > .0025 &&
    //   // secondHistory.inds.atr / secondHistory.k.c < .006 &&
    //   (c - o) < -secondHistory.inds.atr * 5
    //   // candleHistory.slice(-10).filter((e) => e.k.c - e.k.o === 0).length < 5
    // )
    //   return { s: '.0025_5', r: "1,1", matchingCandle: lastHistory}




    // if (
    //   (c - o) / o < -.06 &&
    //   // (c - o) > -secondHistory.inds.atr &&
    //   candleHistory.slice(-25, -1).filter((e) => Math.abs(e.k.c) > Math.abs(c)).length > 25 - 2
    // )
    //   return { s: '65', r: ".5,2", matchingCandle: lastHistory}



    // if (
    //   (c - o) / o < -threshold
    // )
    //   return { s: threshold.toString(), r: ".2,1", matchingCandle: lastHistory}

    // if (
    //   (c - o) / o < -.05 &&
    //   candleHistory.slice(-25, -1).filter((e) => Math.abs(e.k.c) > Math.abs(c)).length > 25 - 2
    // )
    //   return { s: `02-25`, r: ".2,1", matchingCandle: lastHistory}

    // if (
    //   (c - o) / o < -.05 &&
    //   candleHistory.slice(-20, -1).filter((e) => Math.abs(e.k.c - e.k.o) < Math.abs(c - o)).length > 20 - 2
    // )
    //   return { s: `02-20`, r: ".2,1", matchingCandle: lastHistory}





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
