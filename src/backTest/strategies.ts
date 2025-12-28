import { GetKlineHistory } from "api"
import { coinsMap } from "candles_Process"
import { BOT_CONFIG, intervals } from "config"
import { Strategies } from "trades/types"
import { InstrumentsState } from "types"
import { getKey } from "utils"

const { BACK_TEST_INTERVAL } = BOT_CONFIG

async function HigherFrames(name: string, symbol: string, lastHistory: InstrumentsState, results: string[]) {

  // results.push(`${name}_H4`)
  // return

  await GetKlineHistory(intervals[BACK_TEST_INTERVAL].medium, {
    symbols: [symbol],
    UnConfirmed: true,
    maxC: 10,
    limit: 10,
    omitIndicators: true,
    end: lastHistory.k.t,
  })
  const MediumFrameState = coinsMap.get(getKey(symbol, intervals[BACK_TEST_INTERVAL].medium))
  const [prevMediumFrameCandle, lastMediumFrameCandle] = MediumFrameState.slice(-2)

  // if (lastHistory.k.t - lastMediumFrameCandle.k.t < 1000 * 60 * 20 * +BOT_CONFIG.BACK_TEST_INTERVAL) {
  // lastMediumFrameCandle.k.c = Math.max(prevMediumFrameCandle.k.c, lastMediumFrameCandle.k.c)
  // lastMediumFrameCandle.k.o = Math.min(lastMediumFrameCandle.k.o, prevMediumFrameCandle.k.o)
  // }


  if (
    lastMediumFrameCandle.k.c > lastMediumFrameCandle.k.o &&
    lastMediumFrameCandle.ha.c > lastMediumFrameCandle.ha.o
    // && lastHistory.k.c > lastMediumFrameCandle.ha.o
    // prevMediumFrameCandle.ha.c > prevMediumFrameCandle.ha.o
  ) {


    await GetKlineHistory(intervals[BACK_TEST_INTERVAL].high, {
      symbols: [symbol],
      UnConfirmed: true,
      maxC: 10,
      limit: 10,
      omitIndicators: true,
      end: lastHistory.k.t
    })
    const HighFrameState = coinsMap.get(getKey(symbol, intervals[BACK_TEST_INTERVAL].high))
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
      // const lowFrameState = coinsMap.get(getKey(symbol, intervals[BACK_TEST_INTERVAL].low))
      // const [prevlowFrameCandle, lastlowFrameCandle] = lowFrameState.slice(-2)


      // if (lastlowFrameCandle.ha.c > lastlowFrameCandle.ha.o)
      results.push(`${name}_H4`)

    }


  }

}


export async function movingAverageStrategy(symbol: string, candlesHistory: InstrumentsState[]): Promise<Strategies["name"][]> {

  const results = []

  try {

    const [lastHistory, secondHistory] = candlesHistory.slice(-2).reverse()



    // //* ema cross accrued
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
    // if ((lastHistory.inds.ma.ka.s < lastHistory.inds.ma.ka.l
    //   && secondHistory.inds.ma.ka.s > secondHistory.inds.ma.ka.l)
    // )
    //   await HigherFrames("_KAMA_s/l", symbol, lastHistory, results)

    // if ((lastHistory.inds.ma.ka.s < lastHistory.inds.ma.ka.m
    //   && secondHistory.inds.ma.ka.s > secondHistory.inds.ma.ka.m)
    // )
    //   await HigherFrames("_KAMA_s/m", symbol, lastHistory, results)

    // if ((lastHistory.inds.ma.ka.m < lastHistory.inds.ma.ka.l
    //   && secondHistory.inds.ma.ka.m > secondHistory.inds.ma.ka.l)
    // )
    //   await HigherFrames("_KAMA_m/l", symbol, lastHistory, results)



    // if (lastHistory.inds.er10 > 0.9 && lastHistory.inds.ma.ka.s < lastHistory.inds.ma.ka.m)
    //   await HigherFrames("K_er_s/l", symbol, lastHistory, results)
    // if (lastHistory.inds.er10 > 0.9 && lastHistory.inds.ma.e.s < lastHistory.inds.ma.e.m)
    //   await HigherFrames("E_er_s/l", symbol, lastHistory, results)


    if (
      lastHistory.inds.atr > 0 &&
      lastHistory.inds.ma.ka.m - lastHistory.inds.ma.ka.s < lastHistory.inds.atr * 3
      && secondHistory.inds.ma.ka.m - secondHistory.inds.ma.ka.s > lastHistory.inds.atr * 3
    ) {
      await HigherFrames("erSlop_3_s/l", symbol, lastHistory, results)
    }


    return results

  } catch (error) {
    console.error('Error handling movingAverageXStrategy:', error.message);
    return results
  }
}
