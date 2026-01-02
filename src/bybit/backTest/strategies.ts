import { GetKlineHistory } from "bybit/api"
import { assetStore } from "bybit/candles_Process"
import { BOT_CONFIG, intervals } from "bybit/config"
import { detectBreakout, findSwings, generateChannel, isValidPattern } from "indicators"
import { Strategies } from "bybit/trades/types"
import { InstrumentsState } from "types"
import { getKey } from "utils"

const { BACK_TEST_INTERVAL } = BOT_CONFIG

async function HigherFrames(name: string, symbol: string, lastHistory: InstrumentsState, results: string[]) {

  // results.push(`${name}_H4`)
  // return

  await GetKlineHistory({
    interval: intervals[BACK_TEST_INTERVAL].medium,
    symbols: [symbol],
    UnConfirmed: true,
    maxC: 10,
    limit: 10,
    omitIndicators: true,
    end: lastHistory.k.t,
  })
  const MediumFrameState = assetStore.get(getKey(symbol, intervals[BACK_TEST_INTERVAL].medium))
  const [prevMediumFrameCandle, lastMediumFrameCandle] = MediumFrameState.slice(-2)

  // if (lastHistory.k.t - lastMediumFrameCandle.k.t < 1000 * 60 * 20 * +BOT_CONFIG.BACK_TEST_INTERVAL) {
  // lastMediumFrameCandle.k.c = Math.max(prevMediumFrameCandle.k.c, lastMediumFrameCandle.k.c)
  // lastMediumFrameCandle.k.o = Math.min(lastMediumFrameCandle.k.o, prevMediumFrameCandle.k.o)
  // }


  if (
    lastMediumFrameCandle.k.c > lastMediumFrameCandle.k.o
    && lastMediumFrameCandle.ha.c > lastMediumFrameCandle.ha.o
    // && lastHistory.k.c > lastMediumFrameCandle.ha.o
    // prevMediumFrameCandle.ha.c > prevMediumFrameCandle.ha.o
  ) {


    await GetKlineHistory({
      interval: intervals[BACK_TEST_INTERVAL].high,
      symbols: [symbol],
      UnConfirmed: true,
      maxC: 10,
      limit: 10,
      omitIndicators: true,
      end: lastHistory.k.t
    })
    const HighFrameState = assetStore.get(getKey(symbol, intervals[BACK_TEST_INTERVAL].high))
    const [prevHighFrameCandle, lastHighFrameCandle] = HighFrameState.slice(-2)



    if (
      lastHighFrameCandle.ha.c > lastHighFrameCandle.ha.o &&
      lastHighFrameCandle.ha.c > lastHistory.k.c + lastHistory.inds.atr * 4
    ) {

      // await GetKlineHistory(intervals[BACK_TEST_INTERVAL].low, {
      //   symbols: [symbol],
      //   UnConfirmed: true,
      //   maxC: 10,
      //   limit: 10,
      //   omitIndicators: true,
      //   end: lastHistory.k.t,
      // })
      // const lowFrameState = assetStore.get(getKey(symbol, intervals[BACK_TEST_INTERVAL].low))
      // const [prevlowFrameCandle, lastLowFrameCandle] = lowFrameState.slice(-2)


      // if (lastLowFrameCandle.ha.c > lastLowFrameCandle.ha.o)
      //   results.push(`${name}_ha_H4`)

      // if (lastLowFrameCandle.k.c > lastLowFrameCandle.k.o)
      //   results.push(`${name}_k_H4`)

      // if (lastLowFrameCandle.k.c > lastLowFrameCandle.k.o
      //   && lastLowFrameCandle.ha.c > lastLowFrameCandle.ha.o)
      //   results.push(`${name}_kh_H4`)

      results.push(`${name}_H4`)
    }


  }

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




    // //* kama cross accrued
    if ((lastHistory.inds.ma.ka.s < lastHistory.inds.ma.ka.l
      && secondHistory.inds.ma.ka.s > secondHistory.inds.ma.ka.l)
    )
      await HigherFrames("_KAMA_s/l", symbol, lastHistory, results)

    // if ((lastHistory.inds.ma.ka.s < lastHistory.inds.ma.ka.m
    //   && secondHistory.inds.ma.ka.s > secondHistory.inds.ma.ka.m)
    // )
    //   await HigherFrames("_KAMA_s/m", symbol, lastHistory, results)

    // if ((lastHistory.inds.ma.ka.m < lastHistory.inds.ma.ka.l
    //   && secondHistory.inds.ma.ka.m > secondHistory.inds.ma.ka.l)
    // )
    //   await HigherFrames("_KAMA_m/l", symbol, lastHistory, results)



    if (lastHistory.inds.er > 0.9 && lastHistory.inds.ma.ka.s < lastHistory.inds.ma.ka.m)
      await HigherFrames("K_er_s/l", symbol, lastHistory, results)



    if (
      lastHistory.inds.atr > 0 &&
      lastHistory.inds.ma.ka.m - lastHistory.inds.ma.ka.s < lastHistory.inds.atr * 3
      && secondHistory.inds.ma.ka.m - secondHistory.inds.ma.ka.s > lastHistory.inds.atr * 3
    ) {
      await HigherFrames("erSlop_3_s/l", symbol, lastHistory, results)
    }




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

    if (lastHistory.inds.bb.lower > lastHistory.k.o
      && lastHistory.inds.bb.lower < lastHistory.k.c)
      await HigherFrames("bb", symbol, lastHistory, results)



    return results

  } catch (error) {
    console.error('Error handling movingAverageXStrategy:', error.message);
    return results
  }
}
