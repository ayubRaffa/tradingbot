import { Strategies } from "trades/types"
import { GetKlineHistory } from "../api"
import { coinsMap } from "../candles_Process"
import { InstrumentsState } from "../types"
import { getKey, getKeySects } from "../utils"
import { intervals } from "config"
import { traderBoy } from "alerts/telegram"




export async function movingAverageStrategy(key: string, candlesHistory: InstrumentsState[]): Promise<Strategies["name"]> {


    try {

        const [lastHistory, secondHistory] = candlesHistory.slice(-2).reverse()



        //* golden cross accrued
        if ((lastHistory.inds.ma.e.s > lastHistory.inds.ma.e.m
            && secondHistory.inds.ma.e.s < secondHistory.inds.ma.e.m)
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
                const [lastHighFrameCandle] = coinsMap
                    .get(getKey(symbol, high, "temp"))
                    .slice(-1)
                coinsMap.delete(getKey(symbol, high, "temp"))



                if (
                    lastHighFrameCandle.ha.c > lastHighFrameCandle.ha.o &&
                    lastHighFrameCandle.ha.c > lastHistory.k.c + lastHistory.inds.atr * 4) {
                    return 'movingAverageX_s/m_H4'
                }

            }

        }
        return null

    } catch (error) {
        console.error('Error handling movingAverageXStrategy:', error.message);
        traderBoy().send(`error movingAverageXStrategy: ${error.toString()}`)
        return null

    }
}
export async function reversedEmaStrategy(key: string, candlesHistory: InstrumentsState[]): Promise<Strategies["name"]> {


    try {

        const [lastHistory, secondHistory] = candlesHistory.slice(-2).reverse()



        //* golden cross accrued
        if ((lastHistory.inds.ma.e.s < lastHistory.inds.ma.e.m
            && secondHistory.inds.ma.e.s > secondHistory.inds.ma.e.m)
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
                const [lastHighFrameCandle] = coinsMap
                    .get(getKey(symbol, high, "temp"))
                    .slice(-1)
                coinsMap.delete(getKey(symbol, high, "temp"))



                if (
                    lastHighFrameCandle.ha.c > lastHighFrameCandle.ha.o &&
                    lastHighFrameCandle.ha.c > lastHistory.k.c + lastHistory.inds.atr * 4) {
                    return 'reversedMA_X_s/m_H4'
                }

            }

        }
        if ((lastHistory.inds.ma.e.s < lastHistory.inds.ma.e.l
            && secondHistory.inds.ma.e.s > secondHistory.inds.ma.e.l)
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
                const [lastHighFrameCandle] = coinsMap
                    .get(getKey(symbol, high, "temp"))
                    .slice(-1)
                coinsMap.delete(getKey(symbol, high, "temp"))



                if (
                    lastHighFrameCandle.ha.c > lastHighFrameCandle.ha.o &&
                    lastHighFrameCandle.ha.c > lastHistory.k.c + lastHistory.inds.atr * 4) {


                    return 'reversedMA_X_s/l_H4'
                }

            }

        }
        if ((lastHistory.inds.ma.e.m < lastHistory.inds.ma.e.l
            && secondHistory.inds.ma.e.m > secondHistory.inds.ma.e.l)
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
                const [lastHighFrameCandle] = coinsMap
                    .get(getKey(symbol, high, "temp"))
                    .slice(-1)
                coinsMap.delete(getKey(symbol, high, "temp"))



                if (
                    lastHighFrameCandle.ha.c > lastHighFrameCandle.ha.o &&
                    lastHighFrameCandle.ha.c > lastHistory.k.c + lastHistory.inds.atr * 4) {


                    return 'reversedMA_X_m/l_H4'
                }

            }

        }


        return null

    } catch (error) {
        console.error('Error handling movingAverageXStrategy:', error.message);
        traderBoy().send(`error movingAverageXStrategy: ${error.toString()}`)
        return null

    }
}