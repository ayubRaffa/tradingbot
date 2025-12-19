import { GetKlineHistory } from "api"
import { coinsMap } from "candles_Process"
import { BOT_CONFIG, intervals } from "config"
import { Strategies } from "trades/types"
import { InstrumentsState } from "types"
import { getKey } from "utils"

const { BACK_TEST_INTERVAL } = BOT_CONFIG


export async function movingAverage_Kama2Strategy(symbol: string, candlesHistory: InstrumentsState[]): Promise<Strategies["name"][]> {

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




      if (
        lastMediumFrameCandle.k.c > lastMediumFrameCandle.k.o &&
        lastMediumFrameCandle.ha.c > lastMediumFrameCandle.ha.o
        // && lastMediumFrameCandle.ha.c - lastMediumFrameCandle.ha.o >
        // prevMediumFrameCandle.ha.c - prevMediumFrameCandle.ha.o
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
          lastHighFrameCandle.k.c > lastHistory.k.c + lastHistory.inds.atr * 4) {
          results.push('movingAverageX_KAMA_Hless_H4')

        }
        if (
          lastHighFrameCandle.ha.c > lastHighFrameCandle.ha.o &&
          lastHighFrameCandle.k.c > lastHistory.k.c + lastHistory.inds.atr * 2) {
          results.push('movingAverageX_KAMA_Hless_H2')

        }
        if (
          lastHighFrameCandle.ha.c > lastHighFrameCandle.ha.o &&
          lastHighFrameCandle.k.c > lastHistory.k.c) {
          results.push('movingAverageX_KAMA_less_HH')

        }

        if (
          lastHighFrameCandle.ha.c > prevHighFrameCandle.ha.c &&
          lastHighFrameCandle.ha.c > lastHighFrameCandle.ha.o
          && lastHighFrameCandle.k.h - lastHighFrameCandle.k.c
          < lastHighFrameCandle.k.c - lastHighFrameCandle.k.o
        ) {
          results.push('movingAverageX_KAMA_less_8A-W')

        }
        // if (
        //   lastHighFrameCandle.ha.c > prevHighFrameCandle.ha.c &&
        //   lastHighFrameCandle.ha.c > lastHighFrameCandle.ha.o
        //   && lastHighFrameCandle.ha.h - lastHighFrameCandle.ha.c
        //   < lastHighFrameCandle.ha.c - lastHighFrameCandle.ha.o
        // ) {
        //   results.push('movingAverageX_KAMA_less_8A-WH')

        // }
        if (
          lastHighFrameCandle.ha.c > prevHighFrameCandle.ha.c
          && lastHighFrameCandle.k.h - lastHighFrameCandle.k.c
          < lastHighFrameCandle.k.c - lastHighFrameCandle.k.o
        ) {
          results.push('movingAverageX_KAMA_less_8W')

        }
        // if (
        //   lastHighFrameCandle.ha.c > prevHighFrameCandle.ha.c
        //   && lastHighFrameCandle.ha.h - lastHighFrameCandle.ha.c
        //   < lastHighFrameCandle.ha.c - lastHighFrameCandle.ha.o
        // ) {
        //   results.push('movingAverageX_KAMA_8less_WH')

        // }


        if (
          lastHighFrameCandle.k.c > lastHighFrameCandle.k.o
          && lastHighFrameCandle.ha.c > prevHighFrameCandle.ha.c

        ) {

          results.push('movingAverageX_KAMA_less_8K')

        }
        if (
          lastHighFrameCandle.k.c > lastHighFrameCandle.k.o
          && lastHighFrameCandle.ha.c > prevHighFrameCandle.ha.c
          && lastHighFrameCandle.ha.o < lastHighFrameCandle.k.c

        ) {

          results.push('movingAverageX_KAMA_less_8K+')

        }

        if (lastHighFrameCandle.ha.c > prevHighFrameCandle.ha.c

        ) {

          results.push('movingAverageX_KAMAless__8')

        }
        if (lastHighFrameCandle.ha.c > prevHighFrameCandle.ha.c
          && lastHighFrameCandle.ha.o < lastHighFrameCandle.k.c
        ) {

          results.push('movingAverageX_KAMAless__8+')

        }
        if (lastHighFrameCandle.ha.c > prevHighFrameCandle.ha.c &&
          lastHighFrameCandle.k.c > lastHighFrameCandle.k.o &&
          lastHighFrameCandle.ha.c > lastHighFrameCandle.ha.o

        ) {

          results.push('movingAverageX_KAMA_less_8A')

        }
        if (lastHighFrameCandle.ha.c > prevHighFrameCandle.ha.c &&
          lastHighFrameCandle.ha.c > lastHighFrameCandle.ha.o
        ) {

          results.push('movingAverageX_KAMA_less_8A-')

        }
        if (lastHighFrameCandle.ha.c > prevHighFrameCandle.ha.c &&
          lastHighFrameCandle.ha.c > lastHighFrameCandle.ha.o
          && lastHighFrameCandle.ha.o < lastHighFrameCandle.k.c
        ) {

          results.push('movingAverageX_KAMA_less_8A-+')

        }
        if (lastHighFrameCandle.ha.c > prevHighFrameCandle.ha.c
          && lastHighFrameCandle.ha.c - lastHighFrameCandle.ha.o >
          prevHighFrameCandle.ha.c - prevHighFrameCandle.ha.o

        ) {

          results.push('movingAverageX_KAMA_less_8B')

        }
        if (
          lastHighFrameCandle.k.c > lastHighFrameCandle.k.o &&
          lastHighFrameCandle.ha.c > lastHighFrameCandle.ha.o
          && lastHighFrameCandle.ha.c - lastHighFrameCandle.ha.o >
          prevHighFrameCandle.ha.c - prevHighFrameCandle.ha.o

        ) {

          results.push('movingAverageX_KAMA_less_87')

        }


      }
      if (
        lastMediumFrameCandle.k.c > lastMediumFrameCandle.k.o &&
        lastMediumFrameCandle.ha.c > lastMediumFrameCandle.ha.o
        && lastMediumFrameCandle.ha.c - lastMediumFrameCandle.ha.o >
        prevMediumFrameCandle.ha.c - prevMediumFrameCandle.ha.o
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
          prevHighFrameCandle.k.h > lastHistory.k.c + lastHistory.inds.atr * 4) {
          results.push('movingAverageX_KAMA_HH4P')

        }
        if (
          lastHighFrameCandle.ha.c > lastHighFrameCandle.ha.o &&
          prevHighFrameCandle.k.h > lastHistory.k.c + lastHistory.inds.atr * 2) {
          results.push('movingAverageX_KAMA_HH2P')

        }
        if (
          lastHighFrameCandle.ha.c > lastHighFrameCandle.ha.o &&
          prevHighFrameCandle.k.h > lastHistory.k.c + lastHistory.inds.atr) {
          results.push('movingAverageX_KAMA_HHP')

        }
        if (
          lastHighFrameCandle.ha.c > lastHighFrameCandle.ha.o &&
          lastHighFrameCandle.k.h > lastHistory.k.c + lastHistory.inds.atr * 4) {
          results.push('movingAverageX_KAMA_HH4')

        }
        if (
          lastHighFrameCandle.ha.c > lastHighFrameCandle.ha.o &&
          lastHighFrameCandle.k.h > lastHistory.k.c + lastHistory.inds.atr * 2) {
          results.push('movingAverageX_KAMA_HH2')

        }
        if (
          lastHighFrameCandle.ha.c > lastHighFrameCandle.ha.o &&
          lastHighFrameCandle.k.h > lastHistory.k.c + lastHistory.inds.atr) {
          results.push('movingAverageX_KAMA_HH')

        }

        if (
          lastHighFrameCandle.ha.c > prevHighFrameCandle.ha.c &&
          lastHighFrameCandle.ha.c > lastHighFrameCandle.ha.o
          && lastHighFrameCandle.k.h - lastHighFrameCandle.k.c
          < lastHighFrameCandle.k.c - lastHighFrameCandle.k.o
        ) {
          results.push('movingAverageX_KAMA_8A-W')

        }
        // if (
        //   lastHighFrameCandle.ha.c > prevHighFrameCandle.ha.c &&
        //   lastHighFrameCandle.ha.c > lastHighFrameCandle.ha.o
        //   && lastHighFrameCandle.ha.h - lastHighFrameCandle.ha.c
        //   < lastHighFrameCandle.ha.c - lastHighFrameCandle.ha.o
        // ) {
        //   results.push('movingAverageX_KAMA_8A-WH')

        // }
        if (
          lastHighFrameCandle.ha.c > prevHighFrameCandle.ha.c
          && lastHighFrameCandle.k.h - lastHighFrameCandle.k.c
          < lastHighFrameCandle.k.c - lastHighFrameCandle.k.o
        ) {
          results.push('movingAverageX_KAMA_8W')

        }
        // if (
        //   lastHighFrameCandle.ha.c > prevHighFrameCandle.ha.c
        //   && lastHighFrameCandle.ha.h - lastHighFrameCandle.ha.c
        //   < lastHighFrameCandle.ha.c - lastHighFrameCandle.ha.o
        // ) {
        //   results.push('movingAverageX_KAMA_8WH')

        // }


        if (
          lastHighFrameCandle.k.c > lastHighFrameCandle.k.o
          && lastHighFrameCandle.ha.c > prevHighFrameCandle.ha.c

        ) {

          results.push('movingAverageX_KAMA_8K')

        }
        if (
          lastHighFrameCandle.k.c > lastHighFrameCandle.k.o
          && lastHighFrameCandle.ha.c > prevHighFrameCandle.ha.c
          && lastHighFrameCandle.ha.o < lastHighFrameCandle.k.c

        ) {

          results.push('movingAverageX_KAMA_8K+')

        }

        if (lastHighFrameCandle.ha.c > prevHighFrameCandle.ha.c

        ) {

          results.push('movingAverageX_KAMA_8')

        }
        if (lastHighFrameCandle.ha.c > prevHighFrameCandle.ha.c
          && lastHighFrameCandle.ha.o < lastHighFrameCandle.k.c
        ) {

          results.push('movingAverageX_KAMA_8+')

        }
        if (lastHighFrameCandle.ha.c > prevHighFrameCandle.ha.c &&
          lastHighFrameCandle.k.c > lastHighFrameCandle.k.o &&
          lastHighFrameCandle.ha.c > lastHighFrameCandle.ha.o

        ) {

          results.push('movingAverageX_KAMA_8A')

        }
        if (lastHighFrameCandle.ha.c > prevHighFrameCandle.ha.c &&
          lastHighFrameCandle.ha.c > lastHighFrameCandle.ha.o
        ) {

          results.push('movingAverageX_KAMA_8A-')

        }
        if (lastHighFrameCandle.ha.c > prevHighFrameCandle.ha.c &&
          lastHighFrameCandle.ha.c > lastHighFrameCandle.ha.o
          && lastHighFrameCandle.ha.o < lastHighFrameCandle.k.c
        ) {

          results.push('movingAverageX_KAMA_8A-+')

        }
        if (lastHighFrameCandle.ha.c > prevHighFrameCandle.ha.c
          && lastHighFrameCandle.ha.c - lastHighFrameCandle.ha.o >
          prevHighFrameCandle.ha.c - prevHighFrameCandle.ha.o

        ) {

          results.push('movingAverageX_KAMA_8B')

        }
        if (
          lastHighFrameCandle.k.c > lastHighFrameCandle.k.o &&
          lastHighFrameCandle.ha.c > lastHighFrameCandle.ha.o
          && lastHighFrameCandle.ha.c - lastHighFrameCandle.ha.o >
          prevHighFrameCandle.ha.c - prevHighFrameCandle.ha.o

        ) {

          results.push('movingAverageX_KAMA_87')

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