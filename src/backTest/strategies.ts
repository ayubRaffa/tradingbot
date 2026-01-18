import { GetBybitKlineHistory } from "trades/bybit/api"
import { assetStore } from "candles_Process"
import { BOT_CONFIG, intervals } from "config"
import { ZeroTradesAvg } from "regime"
import { InstrumentsState, Strategies } from "types"
import { getKey } from "utils"

const { BACK_TEST_INTERVAL } = BOT_CONFIG

// async function HigherFrames(name: string, symbol: string, History: InstrumentsState[], results: string[]) {

//   // results.push(`${name}_H4`)
//   const lastHistory = History[History.length - 1]
//   // return

//   // await GetBybitKlineHistory({
//   //   interval: intervals[BACK_TEST_INTERVAL].medium,
//   //   symbols: [symbol],
//   //   UnConfirmed: true,
//   //   maxC: 10,
//   //   limit: 10,
//   //   omitIndicators: true,
//   //   backTest: {
//   //     History,
//   //     end: lastHistory.k.t,
//   //   }
//   // })
//   // const MediumFrameState = assetStore.get(getKey(symbol, intervals[BACK_TEST_INTERVAL].medium))
//   // const [prevMediumFrameCandle, lastMediumFrameCandle] = MediumFrameState.slice(-2)

//   // if (lastHistory.k.t - lastMediumFrameCandle.k.t < .9000 * 60 * 20 * +BOT_CONFIG.BACK_TEST_INTERVAL) {
//   // lastMediumFrameCandle.k.c = Math.max(prevMediumFrameCandle.k.c, lastMediumFrameCandle.k.c)
//   // lastMediumFrameCandle.k.o = Math.min(lastMediumFrameCandle.k.o, prevMediumFrameCandle.k.o)
//   // }


//   // if (
//   //   lastMediumFrameCandle.k.c > lastMediumFrameCandle.k.o
//   //   && lastMediumFrameCandle.ha.c > lastMediumFrameCandle.ha.o
//   //   // && lastHistory.k.c > lastMediumFrameCandle.ha.o
//   //   // prevMediumFrameCandle.ha.c > prevMediumFrameCandle.ha.o
//   // ) {


//   await GetBybitKlineHistory({
//     interval: intervals[BACK_TEST_INTERVAL].high,
//     symbols: [symbol],
//     UnConfirmed: true,
//     maxC: 10,
//     limit: 125,
//     // omitIndicators: true,
//     backTest: {
//       History,
//       end: lastHistory.k.t
//     }
//   })
//   const HighFrameState = assetStore.get(getKey(symbol, intervals[BACK_TEST_INTERVAL].high))
//   const [prevHighFrameCandle, lastHighFrameCandle] = HighFrameState.slice(-2)

//   if (
//     lastHighFrameCandle.ha.c > lastHighFrameCandle.k.c
//     && lastHighFrameCandle.ha.o > lastHighFrameCandle.ha.c
//     && lastHighFrameCandle.k.o > lastHighFrameCandle.k.c
//     && lastHighFrameCandle.inds.ma.e.s > lastHighFrameCandle.k.c
//   ) {
//     results.push(`${name}_bearerer`)
//   }
//   if (
//     lastHighFrameCandle.ha.c > lastHighFrameCandle.k.c
//     && lastHighFrameCandle.ha.o > lastHighFrameCandle.ha.c
//     && lastHighFrameCandle.k.o > lastHighFrameCandle.k.c
//     && lastHighFrameCandle.inds.ma.e.s > lastHighFrameCandle.k.c
//   ) {
//     results.push(`${name}_bearerer_l`)
//   }
//   if (
//     lastHighFrameCandle.ha.c > lastHighFrameCandle.k.c
//     && lastHighFrameCandle.ha.o > lastHighFrameCandle.ha.c
//     && lastHighFrameCandle.k.o > lastHighFrameCandle.k.c
//     && lastHighFrameCandle.inds.ma.e.s > lastHighFrameCandle.k.c
//     && lastHighFrameCandle.inds.ma.e.m > lastHighFrameCandle.inds.ma.e.s
//   ) {
//     results.push(`${name}_bearerer_xl`)
//   }
//   if (
//     lastHighFrameCandle.ha.c > lastHighFrameCandle.k.c
//     && lastHighFrameCandle.ha.o > lastHighFrameCandle.ha.c
//     && lastHighFrameCandle.k.o > lastHighFrameCandle.k.c
//     && lastHighFrameCandle.inds.ma.e.s > lastHighFrameCandle.k.c
//     && lastHighFrameCandle.inds.ma.e.m > lastHighFrameCandle.inds.ma.e.s
//     && lastHighFrameCandle.k.l + lastHistory.inds.atr * 2 > lastHighFrameCandle.k.c
//   ) {
//     results.push(`${name}_bearerer_2xl`)
//   }
//   if (
//     lastHighFrameCandle.ha.c > lastHighFrameCandle.k.c
//     && lastHighFrameCandle.ha.o > lastHighFrameCandle.ha.c
//     && lastHighFrameCandle.k.o > lastHighFrameCandle.k.c
//     && lastHighFrameCandle.inds.ma.e.s > lastHighFrameCandle.k.c
//     && lastHighFrameCandle.inds.ma.e.m > lastHighFrameCandle.inds.ma.e.s
//     && lastHighFrameCandle.k.l + lastHistory.inds.atr * 3 > lastHighFrameCandle.k.c
//   ) {
//     results.push(`${name}_bearerer_3xl`)
//   }
//   if (
//     lastHighFrameCandle.ha.o > lastHighFrameCandle.ha.c
//     && lastHighFrameCandle.k.o > lastHighFrameCandle.k.c
//   ) {
//     results.push(`${name}_bear`)
//   }

//   if (
//     lastHighFrameCandle.ha.c > lastHighFrameCandle.ha.o &&
//     lastHighFrameCandle.inds.ma.e.s > lastHighFrameCandle.inds.ma.e.m) {
//     results.push(`${name}_x`)

//   }
//   if (
//     lastHighFrameCandle.inds.ma.e.s > lastHighFrameCandle.inds.ma.e.m
//     && prevHighFrameCandle.inds.ma.e.s < prevHighFrameCandle.inds.ma.e.m) {
//     results.push(`${name}_xxx`)

//   }
//   if (
//     lastHighFrameCandle.ha.c > lastHighFrameCandle.ha.o &&
//     // lastHighFrameCandle.inds.ma.ka.s > lastHighFrameCandle.inds.ma.ka.m
//     lastHighFrameCandle.ha.c > lastHistory.k.c + lastHistory.inds.atr * 4
//   ) {
//     results.push(`${name}_H4`)

//   }
//   if (
//     lastHighFrameCandle.ha.c > lastHighFrameCandle.ha.o &&
//     // lastHighFrameCandle.inds.ma.ka.s > lastHighFrameCandle.inds.ma.ka.m
//     lastHighFrameCandle.ha.c > lastHistory.k.c + lastHistory.inds.atr * 3
//   ) {
//     results.push(`${name}_H3`)

//   }


//   if (lastHighFrameCandle.inds.ma.ka.s > lastHighFrameCandle.inds.ma.ka.m
//     && prevHighFrameCandle.inds.ma.ka.s < prevHighFrameCandle.inds.ma.ka.m
//   ) {
//     results.push(`${name}_kama`)

//   }
//   if (lastHighFrameCandle.k.c > lastHighFrameCandle.inds.ma.e.s
//     && prevHighFrameCandle.k.c < lastHighFrameCandle.inds.ma.e.s
//   ) {
//     results.push(`${name}_eha`)

//   }


//   // }

// }

function max(i = +BOT_CONFIG.BACK_TEST_INTERVAL) {
  return i === 1 ? 1
    : i === 3 ? 1.5
      : i === 5 ? 2
        : i === 15 ? 3 : 4
}

export function StrategiesV2(symbol: string, candlesHistory: InstrumentsState[]): Strategies["name"][] {
  const results = []

  try {

    const [lastHistory, secondHistory] = candlesHistory.slice(-2).reverse()
    if (!lastHistory.inds.atr) return []
    // if (lastHistory.inds.atr / lastHistory.k.c < 0.005
    // ) return []
    if (ZeroTradesAvg(candlesHistory.slice(-10).map((e) => e.k)) >= 0.1) {
      return []
    }


    // if (
    //   lastHistory.k.c < secondHistory.k.o &&
    //   lastHistory.inds.erRange10 > .7)
    //   results.push("erRange10")
    // // else results.push("---erRange10")

    // if (
    //   lastHistory.k.c < secondHistory.k.o &&
    //   lastHistory.inds.erRange30 > .6)
    //   results.push("erRange30")
    // // else results.push("---erRange30")

    // if (
    //   lastHistory.k.c < secondHistory.k.o &&
    //   lastHistory.inds.erRange50 > .5)
    //   results.push("erRange50")
    // if (
    //   lastHistory.k.c < secondHistory.k.o &&
    //   lastHistory.inds.erRange75 > .4)
    //   results.push("erRange75")

    // if (
    //   lastHistory.k.c > secondHistory.k.o &&
    //   !candlesHistory.slice(-25, -2).find((e) => e.inds?.erRange75 && e.inds?.erRange75 >= .3)
    //   && lastHistory.inds.erRange75 > .3)
    //   results.push("erRange75_find")
    // else results.push("---erRange50")


    if (Math.abs(lastHistory.k.c - lastHistory.k.o) / lastHistory.k.o >= 0.15)
      results.push("co")


    // if (Math.abs(lastHistory.k.h - lastHistory.k.o) / lastHistory.k.o >= 0.2)
    //   results.push("ho")

    // if (
    //   Math.abs(lastHistory.k.c - lastHistory.k.o) / lastHistory.k.o >= 0.1 &&
    //   Math.abs(lastHistory.k.c - lastHistory.k.o) > Math.abs(secondHistory.k.c - secondHistory.k.o) * 150
    //   && Math.abs(secondHistory.k.c - secondHistory.k.o) > 0
    //   // && (secondHistory.k.c - secondHistory.k.o) * 1.1 >= secondHistory.inds.atr
    // )
    //   results.push("-H100")

    // if (
    //   Math.abs(lastHistory.k.c - lastHistory.k.o) / lastHistory.k.o >= 0.1 &&
    //   Math.abs(lastHistory.k.c - lastHistory.k.o) > Math.abs(secondHistory.k.c - secondHistory.k.o) * 100
    //   && Math.abs(secondHistory.k.c - secondHistory.k.o) > 0
    //   // && (secondHistory.k.c - secondHistory.k.o) * 1.1 >= secondHistory.inds.atr
    // )
    //   results.push("-H100")



    // else results.push("pch_rev")



    // results.push("all")



    // if (!candlesHistory
    //   .slice(-3, -1)
    //   .find((e) => e.inds?.atr && e.inds.atr > lastHistory.inds.atr))
    //   results.push("-5+")
    // else results.push("-5+_rev")


    // if (
    //   lastHistory.inds.erxxs >= 0.6
    //   && !candlesHistory.slice(-10, -1).find((e) => e.k.l <= lastHistory.k.c)

    // ) {
    //   results.push("erxxs_10")
    // }



    return results

  } catch (error) {
    console.error('Error handling movingAverageXStrategy:', error.message);
    return results
  }
}
