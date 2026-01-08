import { GetBybitKlineHistory } from "bybit/api"
import { assetStore } from "candles_Process"
import { BOT_CONFIG, intervals } from "config"
import { InstrumentsState, Strategies } from "types"
import { getKey } from "utils"

const { BACK_TEST_INTERVAL } = BOT_CONFIG

async function HigherFrames(name: string, symbol: string, History: InstrumentsState[], results: string[]) {

  // results.push(`${name}_H4`)
  const lastHistory = History[History.length - 1]
  // return

  // await GetBybitKlineHistory({
  //   interval: intervals[BACK_TEST_INTERVAL].medium,
  //   symbols: [symbol],
  //   UnConfirmed: true,
  //   maxC: 10,
  //   limit: 10,
  //   omitIndicators: true,
  //   backTest: {
  //     History,
  //     end: lastHistory.k.t,
  //   }
  // })
  // const MediumFrameState = assetStore.get(getKey(symbol, intervals[BACK_TEST_INTERVAL].medium))
  // const [prevMediumFrameCandle, lastMediumFrameCandle] = MediumFrameState.slice(-2)

  // if (lastHistory.k.t - lastMediumFrameCandle.k.t < 1000 * 60 * 20 * +BOT_CONFIG.BACK_TEST_INTERVAL) {
  // lastMediumFrameCandle.k.c = Math.max(prevMediumFrameCandle.k.c, lastMediumFrameCandle.k.c)
  // lastMediumFrameCandle.k.o = Math.min(lastMediumFrameCandle.k.o, prevMediumFrameCandle.k.o)
  // }


  // if (
  //   lastMediumFrameCandle.k.c > lastMediumFrameCandle.k.o
  //   && lastMediumFrameCandle.ha.c > lastMediumFrameCandle.ha.o
  //   // && lastHistory.k.c > lastMediumFrameCandle.ha.o
  //   // prevMediumFrameCandle.ha.c > prevMediumFrameCandle.ha.o
  // ) {


  await GetBybitKlineHistory({
    interval: intervals[BACK_TEST_INTERVAL].high,
    symbols: [symbol],
    UnConfirmed: true,
    maxC: 10,
    limit: 125,
    // omitIndicators: true,
    backTest: {
      History,
      end: lastHistory.k.t
    }
  })
  const HighFrameState = assetStore.get(getKey(symbol, intervals[BACK_TEST_INTERVAL].high))
  const [prevHighFrameCandle, lastHighFrameCandle] = HighFrameState.slice(-2)

  if (
    lastHighFrameCandle.ha.c > lastHighFrameCandle.k.c
    && lastHighFrameCandle.ha.o > lastHighFrameCandle.ha.c
    && lastHighFrameCandle.k.o > lastHighFrameCandle.k.c
    && lastHighFrameCandle.inds.ma.e.s > lastHighFrameCandle.k.c
  ) {
    results.push(`${name}_bearerer`)
  }
  if (
    lastHighFrameCandle.ha.c > lastHighFrameCandle.k.c
    && lastHighFrameCandle.ha.o > lastHighFrameCandle.ha.c
    && lastHighFrameCandle.k.o > lastHighFrameCandle.k.c
    && lastHighFrameCandle.inds.ma.e.s > lastHighFrameCandle.k.c
  ) {
    results.push(`${name}_bearerer_l`)
  }
  if (
    lastHighFrameCandle.ha.c > lastHighFrameCandle.k.c
    && lastHighFrameCandle.ha.o > lastHighFrameCandle.ha.c
    && lastHighFrameCandle.k.o > lastHighFrameCandle.k.c
    && lastHighFrameCandle.inds.ma.e.s > lastHighFrameCandle.k.c
    && lastHighFrameCandle.inds.ma.e.m > lastHighFrameCandle.inds.ma.e.s
  ) {
    results.push(`${name}_bearerer_xl`)
  }
  if (
    lastHighFrameCandle.ha.c > lastHighFrameCandle.k.c
    && lastHighFrameCandle.ha.o > lastHighFrameCandle.ha.c
    && lastHighFrameCandle.k.o > lastHighFrameCandle.k.c
    && lastHighFrameCandle.inds.ma.e.s > lastHighFrameCandle.k.c
    && lastHighFrameCandle.inds.ma.e.m > lastHighFrameCandle.inds.ma.e.s
    && lastHighFrameCandle.k.l + lastHistory.inds.atr * 2 > lastHighFrameCandle.k.c
  ) {
    results.push(`${name}_bearerer_2xl`)
  }
  if (
    lastHighFrameCandle.ha.c > lastHighFrameCandle.k.c
    && lastHighFrameCandle.ha.o > lastHighFrameCandle.ha.c
    && lastHighFrameCandle.k.o > lastHighFrameCandle.k.c
    && lastHighFrameCandle.inds.ma.e.s > lastHighFrameCandle.k.c
    && lastHighFrameCandle.inds.ma.e.m > lastHighFrameCandle.inds.ma.e.s
    && lastHighFrameCandle.k.l + lastHistory.inds.atr * 3 > lastHighFrameCandle.k.c
  ) {
    results.push(`${name}_bearerer_3xl`)
  }
  if (
    lastHighFrameCandle.ha.o > lastHighFrameCandle.ha.c
    && lastHighFrameCandle.k.o > lastHighFrameCandle.k.c
  ) {
    results.push(`${name}_bear`)
  }

  if (
    lastHighFrameCandle.ha.c > lastHighFrameCandle.ha.o &&
    lastHighFrameCandle.inds.ma.e.s > lastHighFrameCandle.inds.ma.e.m) {
    results.push(`${name}_x`)

  }
  if (
    lastHighFrameCandle.inds.ma.e.s > lastHighFrameCandle.inds.ma.e.m
    && prevHighFrameCandle.inds.ma.e.s < prevHighFrameCandle.inds.ma.e.m) {
    results.push(`${name}_xxx`)

  }
  if (
    lastHighFrameCandle.ha.c > lastHighFrameCandle.ha.o &&
    // lastHighFrameCandle.inds.ma.ka.s > lastHighFrameCandle.inds.ma.ka.m
    lastHighFrameCandle.ha.c > lastHistory.k.c + lastHistory.inds.atr * 4
  ) {
    results.push(`${name}_H4`)

  }
  if (
    lastHighFrameCandle.ha.c > lastHighFrameCandle.ha.o &&
    // lastHighFrameCandle.inds.ma.ka.s > lastHighFrameCandle.inds.ma.ka.m
    lastHighFrameCandle.ha.c > lastHistory.k.c + lastHistory.inds.atr * 3
  ) {
    results.push(`${name}_H3`)

  }


  if (lastHighFrameCandle.inds.ma.ka.s > lastHighFrameCandle.inds.ma.ka.m
    && prevHighFrameCandle.inds.ma.ka.s < prevHighFrameCandle.inds.ma.ka.m
  ) {
    results.push(`${name}_kama`)

  }
  if (lastHighFrameCandle.k.c > lastHighFrameCandle.inds.ma.e.s
    && prevHighFrameCandle.k.c < lastHighFrameCandle.inds.ma.e.s
  ) {
    results.push(`${name}_eha`)

  }


  // }

}


export async function movingAverageStrategy(symbol: string, candlesHistory: InstrumentsState[]): Promise<Strategies["name"][]> {

  const results = []

  try {

    const [lastHistory, secondHistory] = candlesHistory.slice(-2).reverse()

    if (!lastHistory.inds.atr) return []


    // // //* ema cross accrued
    // if ((lastHistory.inds.ma.e.s < lastHistory.inds.ma.e.m
    //   && secondHistory.inds.ma.e.s > secondHistory.inds.ma.e.m)
    // )
    //   await HigherFrames("_ema_s/m", symbol, lastHistory, results)


    // if ((lastHistory.inds.ma.e.s < lastHistory.inds.ma.e.l
    //   && secondHistory.inds.ma.e.s > secondHistory.inds.ma.e.l)
    // )
    //   await HigherFrames("_ema_s/l", symbol, lastHistory, results)


    // if ((lastHistory.inds.ma.e.m < lastHistory.inds.ma.e.l
    //   && secondHistory.inds.ma.e.m > secondHistory.inds.ma.e.l)
    // )
    //   await HigherFrames("_ema_m/l", symbol, lastHistory, results)

    // if (lastHistory.inds.ma.ka.s > lastHistory.inds.ma.ka.l
    //   && secondHistory.inds.ma.ka.s < secondHistory.inds.ma.ka.l
    //   && lastHistory.inds.ers > 0.6
    // )
    //   results.push("kama_0.7")


    // if (lastHistory.inds.ma.ka.s < lastHistory.inds.ma.ka.l
    //   && secondHistory.inds.ma.ka.s > secondHistory.inds.ma.ka.l
    //   && lastHistory.inds.erll >= 0.35
    // )
    //   results.push("r_0.7")
    // if (lastHistory.inds.ma.ka.s > lastHistory.inds.ma.ka.l
    //   && secondHistory.inds.ma.ka.s < secondHistory.inds.ma.ka.l
    //   && lastHistory.inds.erll > 0.4
    // )
    //   results.push("reversed_0.7")


    if (lastHistory.k.c < lastHistory.inds.ma.e.s
      && lastHistory.inds.erll > 0.6
    )
      results.push("lll.7")


    if (lastHistory.ha.o > lastHistory.ha.c
      && lastHistory.inds.erll > 0.6
    )
      results.push("ker.7")




    // // //* kama cross accrued
    // if (lastHistory.inds.ma.ka.s < lastHistory.inds.ma.ka.l
    //   && secondHistory.inds.ma.ka.s > secondHistory.inds.ma.ka.l
    //   && lastHistory.inds.ers > 0.35
    // )
    //   await HigherFrames("_KAMA_s/m", symbol, candlesHistory, results)
    // if (lastHistory.inds.ma.ka.s > lastHistory.inds.ma.ka.l
    //   && secondHistory.inds.ma.ka.s < secondHistory.inds.ma.ka.l
    //   && lastHistory.inds.ers > 0.35
    // )
    //   await HigherFrames("_KAMA_s/m_revesed", symbol, candlesHistory, results)

    // if ((lastHistory.inds.ma.ka.s < lastHistory.inds.ma.ka.m
    //   && secondHistory.inds.ma.ka.s > secondHistory.inds.ma.ka.m)
    // )
    //   await HigherFrames("_KAMA_s/m", symbol, candlesHistory, results)

    // if ((lastHistory.inds.ma.ka.m < lastHistory.inds.ma.ka.l
    //   && secondHistory.inds.ma.ka.m > secondHistory.inds.ma.ka.l)
    // )
    //   await HigherFrames("_KAMA_m/l", symbol, candlesHistory, results)



    // if (lastHistory.inds.erm > 0.8 && lastHistory.inds.ma.ka.s < lastHistory.inds.ma.ka.m)
    //   await HigherFrames("K_er_s/l", symbol, candlesHistory, results)



    // if (
    //   lastHistory.inds.ma.ka.m - lastHistory.inds.ma.ka.s < lastHistory.inds.atr * 2.5
    //   && secondHistory.inds.ma.ka.m - secondHistory.inds.ma.ka.s > lastHistory.inds.atr * 2.5
    // ) {
    //   await HigherFrames("erSlop_3_s/l", symbol, candlesHistory, results)
    // }




    // const { swingHighs, swingLows } = findSwings(candlesHistory.map((e) => e.k).slice(0, -2), 35)
    // // console.log("🚀 ~ movingAverageStrategy ~ swingHighs:", swingHighs)
    // const channel = generateChannel(swingHighs, swingLows);
    // if (channel) {
    //   // console.log("🚀 ~ movingAverageStrategy ~ channel:", channel)
    //   if (isValidPattern(channel.support, channel.resistance, lastHistory.inds.atr)) {


    //     const breakout = detectBreakout(
    //       lastHistory.k.c,
    //       candlesHistory.length - 1,
    //       channel,
    //       lastHistory.inds.atr * 0.5 // recommended
    //     );
    //     // console.log("🚀 ~ movingAverageStrategy ~ breakout:", breakout)

    //     if (breakout == "UP") results.push("up")
    //     if (breakout == "DOWN") results.push("DOWN")
    //   }
    // }

    // if (lastHistory.inds.bb.lower > lastHistory.k.o
    //   && lastHistory.inds.bb.lower < lastHistory.k.c)
    //   await HigherFrames("bb", symbol, candlesHistory, results)






    return results

  } catch (error) {
    console.error('Error handling movingAverageXStrategy:', error.message);
    return results
  }
}
