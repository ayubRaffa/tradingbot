import { GetKlineHistory } from "api"
import { coinsMap } from "candles_Process"
import { BOT_CONFIG, intervals } from "config"
import { Strategies } from "trades/types"
import { InstrumentsState } from "types"
import { getKey } from "utils"

const { BACK_TEST_INTERVAL } = BOT_CONFIG




export async function movingAverageStrategy(symbol: string, candlesHistory: InstrumentsState[]): Promise<Strategies["name"][]> {

  const results = []

  try {

    const [lastHistory, secondHistory] = candlesHistory.slice(-2).reverse()



    //* golden cross accrued
    if ((lastHistory.inds.ma.e.s < lastHistory.inds.ma.e.m
      && secondHistory.inds.ma.e.s > secondHistory.inds.ma.e.m)
    ) {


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
      lastMediumFrameCandle.k.c = Math.max(prevMediumFrameCandle.k.c, lastMediumFrameCandle.k.c)
      lastMediumFrameCandle.k.o = Math.min(lastMediumFrameCandle.k.o, prevMediumFrameCandle.k.o)
      // }


      if (
        // lastMediumFrameCandle.k.c > lastMediumFrameCandle.k.o &&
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
          lastHighFrameCandle.ha.c > lastHistory.k.c + lastHistory.inds.atr * 4) {
          results.push('movingAverageX_s/m_H4')

        }
        if (lastHighFrameCandle.ha.c > lastHighFrameCandle.ha.o &&
          lastHighFrameCandle.ha.c > lastHistory.k.c + lastHistory.inds.atr * 5) {
          results.push("movingAverageX_s/m_h5")
        }


      }

    }

    if ((lastHistory.inds.ma.e.s < lastHistory.inds.ma.e.l
      && secondHistory.inds.ma.e.s > secondHistory.inds.ma.e.l)
    ) {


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
      lastMediumFrameCandle.k.c = Math.max(prevMediumFrameCandle.k.c, lastMediumFrameCandle.k.c)
      lastMediumFrameCandle.k.o = Math.min(lastMediumFrameCandle.k.o, prevMediumFrameCandle.k.o)
      // }


      if (
        // lastMediumFrameCandle.k.c > lastMediumFrameCandle.k.o &&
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
          lastHighFrameCandle.ha.c > lastHistory.k.c + lastHistory.inds.atr * 4) {
          results.push('movingAverageX_s/l_H4')

        }
        if (lastHighFrameCandle.ha.c > lastHighFrameCandle.ha.o &&
          lastHighFrameCandle.ha.c > lastHistory.k.c + lastHistory.inds.atr * 5) {
          results.push("movingAverageX_s/l_h5")
        }

      }

    }

    if ((lastHistory.inds.ma.e.m < lastHistory.inds.ma.e.l
      && secondHistory.inds.ma.e.m > secondHistory.inds.ma.e.l)
    ) {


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
      lastMediumFrameCandle.k.c = Math.max(prevMediumFrameCandle.k.c, lastMediumFrameCandle.k.c)
      lastMediumFrameCandle.k.o = Math.min(lastMediumFrameCandle.k.o, prevMediumFrameCandle.k.o)
      // }


      if (
        // lastMediumFrameCandle.k.c > lastMediumFrameCandle.k.o &&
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
          lastHighFrameCandle.ha.c > lastHistory.k.c + lastHistory.inds.atr * 4) {
          results.push('movingAverageX_m/l_H4')

        }
        if (lastHighFrameCandle.ha.c > lastHighFrameCandle.ha.o &&
          lastHighFrameCandle.ha.c > lastHistory.k.c + lastHistory.inds.atr * 5) {
          results.push("movingAverageX_m/l_h5")
        }

      }

    }

    return results

  } catch (error) {
    console.error('Error handling movingAverageXStrategy:', error.message);
    // console.log(candlesHistory.length, symbol)
    return results
    // traderBoy().send(`error movingAverageXStrategy: ${error.toString()}`)

  }
}
export async function movingAverage_KamaStrategy(symbol: string, candlesHistory: InstrumentsState[]): Promise<Strategies["name"][]> {

  const results = []

  try {

    const [lastHistory, secondHistory] = candlesHistory.slice(-2).reverse()



    //* golden cross accrued
    if ((lastHistory.inds.ma.ka.s < lastHistory.inds.ma.ka.l
      && secondHistory.inds.ma.ka.s > secondHistory.inds.ma.ka.l)
    ) {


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
      lastMediumFrameCandle.k.c = Math.max(prevMediumFrameCandle.k.c, lastMediumFrameCandle.k.c)
      lastMediumFrameCandle.k.o = Math.min(lastMediumFrameCandle.k.o, prevMediumFrameCandle.k.o)
      // }


      if (
        // lastMediumFrameCandle.k.c > lastMediumFrameCandle.k.o &&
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
          lastHighFrameCandle.ha.c > lastHistory.k.c + lastHistory.inds.atr * 4) {
          results.push('movingAverageX_KAMA_s/l_H4')

        }
        if (lastHighFrameCandle.ha.c > lastHighFrameCandle.ha.o &&
          lastHighFrameCandle.ha.c > lastHistory.k.c + lastHistory.inds.atr * 5) {
          results.push("KAMA_s/l_h5")
        }


      }

    }
    if ((lastHistory.inds.ma.ka.s < lastHistory.inds.ma.ka.m
      && secondHistory.inds.ma.ka.s > secondHistory.inds.ma.ka.m)
    ) {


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
      lastMediumFrameCandle.k.c = Math.max(prevMediumFrameCandle.k.c, lastMediumFrameCandle.k.c)
      lastMediumFrameCandle.k.o = Math.min(lastMediumFrameCandle.k.o, prevMediumFrameCandle.k.o)
      // }


      if (
        // lastMediumFrameCandle.k.c > lastMediumFrameCandle.k.o &&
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
          lastHighFrameCandle.ha.c > lastHistory.k.c + lastHistory.inds.atr * 4) {
          results.push('movingAverageX_KAMA_s/m_H4')

        }
        if (lastHighFrameCandle.ha.c > lastHighFrameCandle.ha.o &&
          lastHighFrameCandle.ha.c > lastHistory.k.c + lastHistory.inds.atr * 5) {
          results.push("KAMA_s/m_h5")
        }

      }

    }
    if ((lastHistory.inds.ma.ka.m < lastHistory.inds.ma.ka.l
      && secondHistory.inds.ma.ka.m > secondHistory.inds.ma.ka.l)
    ) {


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
      lastMediumFrameCandle.k.c = Math.max(prevMediumFrameCandle.k.c, lastMediumFrameCandle.k.c)
      lastMediumFrameCandle.k.o = Math.min(lastMediumFrameCandle.k.o, prevMediumFrameCandle.k.o)
      // }

      if (
        // lastMediumFrameCandle.k.c > lastMediumFrameCandle.k.o &&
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
          lastHighFrameCandle.ha.c > lastHistory.k.c + lastHistory.inds.atr * 4) {
          results.push('movingAverageX_KAMA_m/l_H4')

        }
        if (lastHighFrameCandle.ha.c > lastHighFrameCandle.ha.o &&
          lastHighFrameCandle.ha.c > lastHistory.k.c + lastHistory.inds.atr * 5) {
          results.push("_KAMA_m/l_h5")
        }

      }

    }
    return results

  } catch (error) {
    console.error('Error handling movingAverageXStrategy:', error.message);
    // console.log(candlesHistory.length, symbol)
    return results
    // traderBoy().send(`error movingAverageXStrategy: ${error.toString()}`)

  }
}
