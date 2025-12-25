import { traderBoy } from "alerts/telegram"
import { GetKlineHistory } from "api"
import { coinsMap } from "candles_Process"
import { intervals } from "config"
import { Strategies } from "trades/types"
import { InstrumentsState } from "types"
import { getKey, getKeySects } from "utils"

export async function reversedKamaV2Strategy(key: string, candlesHistory: InstrumentsState[]): Promise<Strategies["name"]> {



  try {

    const [lastHistory, secondHistory] = candlesHistory.slice(-2).reverse()



    //* golden cross accrued
    if (
      (lastHistory.inds.ma.ka.s < lastHistory.inds.ma.ka.l
        && secondHistory.inds.ma.ka.s > secondHistory.inds.ma.ka.l)
    ) {



      const { interval, symbol } = getKeySects(key)


      const { medium } = intervals[interval]
      await GetKlineHistory(medium, {
        symbols: [symbol],
        UnConfirmed: true,
        limit: 10,
        omitIndicators: true,
        tag: "temp",
      })
      const [prevMediumFrameCandle, lastMediumFrameCandle] = coinsMap
        .get(getKey(symbol, medium, "temp"))
        .slice(-2)
      coinsMap.delete(getKey(symbol, medium, "temp"))



      if (
        lastMediumFrameCandle.k.c > lastMediumFrameCandle.k.o &&
        lastMediumFrameCandle.ha.c > lastMediumFrameCandle.ha.o
      ) {

        const { high } = intervals[interval]
        await GetKlineHistory(high, {
          symbols: [symbol],
          UnConfirmed: true,
          limit: 10,
          omitIndicators: true,
          tag: "temp"
        })
        const [prevHighFrameCandle, lastHighFrameCandle] = coinsMap
          .get(getKey(symbol, high, "temp"))
          .slice(-2)
        coinsMap.delete(getKey(symbol, high, "temp"))

        if (
          lastHighFrameCandle.ha.c > lastHighFrameCandle.ha.o &&
          lastHighFrameCandle.ha.c > lastHistory.k.c + lastHistory.inds.atr * 4) {

          return 'reversedKamaX_s/l_H4'

        }

      }


    }

    if (
      (lastHistory.inds.ma.ka.s < lastHistory.inds.ma.ka.m
        && secondHistory.inds.ma.ka.s > secondHistory.inds.ma.ka.m)
    ) {



      const { interval, symbol } = getKeySects(key)


      const { medium } = intervals[interval]
      await GetKlineHistory(medium, {
        symbols: [symbol],
        UnConfirmed: true,
        limit: 10,
        omitIndicators: true,
        tag: "temp",
      })
      const [prevMediumFrameCandle, lastMediumFrameCandle] = coinsMap
        .get(getKey(symbol, medium, "temp"))
        .slice(-2)
      coinsMap.delete(getKey(symbol, medium, "temp"))



      if (
        lastMediumFrameCandle.k.c > lastMediumFrameCandle.k.o &&
        lastMediumFrameCandle.ha.c > lastMediumFrameCandle.ha.o
      ) {

        const { high } = intervals[interval]
        await GetKlineHistory(high, {
          symbols: [symbol],
          UnConfirmed: true,
          limit: 10,
          omitIndicators: true,
          tag: "temp"
        })
        const [prevHighFrameCandle, lastHighFrameCandle] = coinsMap
          .get(getKey(symbol, high, "temp"))
          .slice(-2)
        coinsMap.delete(getKey(symbol, high, "temp"))

        if (
          lastHighFrameCandle.ha.c > lastHighFrameCandle.ha.o &&
          lastHighFrameCandle.ha.c > lastHistory.k.c + lastHistory.inds.atr * 4) {

          return 'reversedKamaX_s/m_H4'

        }

      }


    }

    if (
      (lastHistory.inds.ma.ka.m < lastHistory.inds.ma.ka.l
        && secondHistory.inds.ma.ka.m > secondHistory.inds.ma.ka.l)
    ) {



      const { interval, symbol } = getKeySects(key)


      const { medium } = intervals[interval]
      await GetKlineHistory(medium, {
        symbols: [symbol],
        UnConfirmed: true,
        limit: 10,
        omitIndicators: true,
        tag: "temp",
      })
      const [prevMediumFrameCandle, lastMediumFrameCandle] = coinsMap
        .get(getKey(symbol, medium, "temp"))
        .slice(-2)
      coinsMap.delete(getKey(symbol, medium, "temp"))



      if (
        lastMediumFrameCandle.k.c > lastMediumFrameCandle.k.o &&
        lastMediumFrameCandle.ha.c > lastMediumFrameCandle.ha.o
      ) {

        const { high } = intervals[interval]
        await GetKlineHistory(high, {
          symbols: [symbol],
          UnConfirmed: true,
          limit: 10,
          omitIndicators: true,
          tag: "temp"
        })
        const [prevHighFrameCandle, lastHighFrameCandle] = coinsMap
          .get(getKey(symbol, high, "temp"))
          .slice(-2)
        coinsMap.delete(getKey(symbol, high, "temp"))

        if (
          lastHighFrameCandle.ha.c > lastHighFrameCandle.ha.o &&
          lastHighFrameCandle.ha.c > lastHistory.k.c + lastHistory.inds.atr * 4) {

          return 'reversedKamaX_m/l_H4'

        }

      }


    }

    return null

  } catch (error) {
    console.error('Error handling movingAverageXStrategy:', error.message);
    traderBoy().send(`error movingAverageXStrategy: ${error.toString()}`)
    // console.log(candlesHistory.length, symbol)
    return null

  }
}
export async function kamaV2Strategy(key: string, candlesHistory: InstrumentsState[]): Promise<Strategies["name"]> {



  try {

    const [lastHistory, secondHistory] = candlesHistory.slice(-2).reverse()



    //* golden cross accrued
    if (
      (lastHistory.inds.ma.ka.s > lastHistory.inds.ma.ka.l
        && secondHistory.inds.ma.ka.s < secondHistory.inds.ma.ka.l)
    ) {



      const { interval, symbol } = getKeySects(key)


      const { medium } = intervals[interval]
      await GetKlineHistory(medium, {
        symbols: [symbol],
        UnConfirmed: true,
        limit: 10,
        omitIndicators: true,
        tag: "temp",
      })
      const [prevMediumFrameCandle, lastMediumFrameCandle] = coinsMap
        .get(getKey(symbol, medium, "temp"))
        .slice(-2)
      coinsMap.delete(getKey(symbol, medium, "temp"))



      if (
        lastMediumFrameCandle.k.c > lastMediumFrameCandle.k.o
        && lastMediumFrameCandle.ha.c > lastMediumFrameCandle.ha.o
      ) {

        const { high } = intervals[interval]
        await GetKlineHistory(high, {
          symbols: [symbol],
          UnConfirmed: true,
          limit: 10,
          omitIndicators: true,
          tag: "temp"
        })
        const [prevHighFrameCandle, lastHighFrameCandle] = coinsMap
          .get(getKey(symbol, high, "temp"))
          .slice(-2)
        coinsMap.delete(getKey(symbol, high, "temp"))

        if (
          lastHighFrameCandle.ha.c > lastHighFrameCandle.ha.o &&
          lastHighFrameCandle.ha.c > lastHistory.k.c + lastHistory.inds.atr * 4) {

          await traderBoy().send(`
                             match  ${key}
                        strategy: ${"kamaX__H4"}
                    t :${new Date(lastHistory.k.t)}

                        medium :${medium}
                    t :${new Date(lastMediumFrameCandle.k.t)}
                        lastMediumFrameCandle.ha:${JSON.stringify(lastMediumFrameCandle.ha)}
                        prevMediumFrameCandle.ha:${JSON.stringify(prevMediumFrameCandle.ha)}

                        lastMediumFrameCandle.k:${JSON.stringify(lastMediumFrameCandle.k)}
                        prevMediumFrameCandle.k:${JSON.stringify(prevMediumFrameCandle.k)}


                        high: ${high}
                    t :${new Date(lastHighFrameCandle.k.t)}
                      lastHighFrameCandle.ha:${JSON.stringify(lastHighFrameCandle.ha)}
                        prevHighFrameCandle.ha:${JSON.stringify(prevHighFrameCandle.ha)}

                        lastHighFrameCandle.k:${JSON.stringify(lastHighFrameCandle.k)}
                        prevHighFrameCandle.k:${JSON.stringify(prevHighFrameCandle.k)}
                        `)

          return 'KamaX__H4'

        }
        // if (
        //   lastHighFrameCandle.k.c > lastHighFrameCandle.k.o
        //   && lastHighFrameCandle.ha.c > lastHighFrameCandle.ha.o

        // ) {
        //   return "movingAverageX_KAMA_less_87"

        // }

        // if (
        //   lastHighFrameCandle.ha.c > prevHighFrameCandle.ha.c &&
        //   lastHighFrameCandle.ha.c > lastHighFrameCandle.ha.o
        //   && lastHighFrameCandle.k.h - lastHighFrameCandle.k.c
        //   < lastHighFrameCandle.k.c - lastHighFrameCandle.k.o
        // ) {
        //   return "movingAverageX_KAMA_less_8A-W"

        // }


        // if (lastHighFrameCandle.ha.c > prevHighFrameCandle.ha.c &&
        //   lastHighFrameCandle.ha.c > lastHighFrameCandle.ha.o
        //   && lastHighFrameCandle.ha.o < lastHighFrameCandle.k.c
        // ) {
        //   return "movingAverageX_KAMA_less_8A-+"

        // }


      }


    }



    return null

  } catch (error) {
    console.error('Error handling movingAverageXStrategy:', error.message);
    traderBoy().send(`error movingAverageXStrategy: ${error.toString()}`)
    // console.log(candlesHistory.length, symbol)
    return null

  }
}