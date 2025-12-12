import { Strategies } from "trades/types"
import { GetKlineHistory } from "../api"
import { coinsMap } from "../candles_Process"
import { InstrumentsState } from "../types"
import { getKey } from "../utils"
import { intervals } from "config"







export async function KamaV2Strategy(key: string, candlesHistory: InstrumentsState[]): Promise<Strategies["name"]> {

    const [interval, symbol] = key.split('.')

    try {

        const [lastHistory, secondHistory] = candlesHistory.slice(-4).reverse()



        //* golden cross accrued
        if ((lastHistory.inds.ma.ka.s < lastHistory.inds.ma.ka.l
            && secondHistory.inds.ma.ka.s > secondHistory.inds.ma.ka.l)
        ) {

            // if (interval !== "1") {
            //     console.log(interval)
            //     console.log(key)
            //     console.log("lastHistory", lastHistory.k)
            //     console.log("secondHistory", secondHistory.k)
            //     console.log(lastHistory.ha)
            //     console.log(lastHistory.inds.ma.ka.s)
            // }


            const { medium } = intervals[interval]
            await GetKlineHistory(medium, {
                symbols: [symbol],
                UnConfirmed: true,
                limit: 10,
                omitIndicators: true,
                debug: true,
                end: lastHistory.k.t
            })
            const [prevMediumFrameCandle, lastMediumFrameCandle] = coinsMap
                .get(getKey(symbol, medium))
                .slice(-2)
            coinsMap.delete(getKey(symbol, medium))





            if (
                lastMediumFrameCandle.k.c > lastMediumFrameCandle.k.o
                && lastMediumFrameCandle.ha.c > lastMediumFrameCandle.ha.o
                && lastMediumFrameCandle.ha.c - lastMediumFrameCandle.ha.o >
                prevMediumFrameCandle.ha.c - prevMediumFrameCandle.ha.o
                // && lastMediumFrameCandle.k.c > lastMediumFrameCandle.inds.ma.e.s
            ) {

                console.count("4")
                const { high } = intervals[interval]
                await GetKlineHistory(high, {
                    symbols: [symbol],
                    UnConfirmed: true,
                    limit: 10,
                    omitIndicators: true,
                    end: lastHistory.k.t
                })
                const [prevHighFrameCandle, lastHighFrameCandle] = coinsMap
                    .get(getKey(symbol, high))
                    .slice(-2)
                coinsMap.delete(getKey(symbol, high))
                console.count("5")


                // if (lastHighFrameCandle.ha.c > prevHighFrameCandle.ha.c
                //     // lastHighFrameCandle.k.c > lastHighFrameCandle.k.o &&
                //     // lastHighFrameCandle.ha.c > lastHighFrameCandle.ha.o

                // ) {

                //     results.push('movingAverageX_KAMA_8')

                // }
                // if (lastHighFrameCandle.ha.c > prevHighFrameCandle.ha.c &&
                //     lastHighFrameCandle.k.c > lastHighFrameCandle.k.o &&
                //     lastHighFrameCandle.ha.c > lastHighFrameCandle.ha.o

                // ) {
                //     return "movingAverageX_KAMA"
                //     results.push('movingAverageX_KAMA_8A')

                // }
                if (lastHighFrameCandle.ha.c > prevHighFrameCandle.ha.c &&
                    lastHighFrameCandle.ha.c > lastHighFrameCandle.ha.o
                ) {
                    console.log(`
                        match
                        ${key}
                        c:${lastHistory.k.c}
                        h:${lastHistory.k.h}
                        l:${lastHistory.k.l}
                        ${lastHistory.inds.ma.ka.s}
                        `)
                    // results.push('movingAverageX_KAMA_8A-')
                    return "movingAverageX_KAMA"
                }
                // if (lastHighFrameCandle.ha.c > prevHighFrameCandle.ha.c
                //     && lastHighFrameCandle.ha.c - lastHighFrameCandle.ha.o >
                //     prevHighFrameCandle.ha.c - prevHighFrameCandle.ha.o

                // ) {

                //     results.push('movingAverageX_KAMA_8B')

                // }

            }


        }



        return null

    } catch (error) {
        console.error('Error handling movingAverageXStrategy:', error.message);
        // console.log(candlesHistory.length, symbol)
        return null
        // traderBoy().send(`error movingAverageXStrategy: ${error.toString()}`)

    }
}
export async function movingAverage_Kama2Strategy(key: string, candlesHistory: InstrumentsState[]): Promise<Strategies["name"][]> {

    const results = []
    const [symbol, interval] = key.split('.')

    try {

        const [lastHistory, secondHistory] = candlesHistory.slice(-4).reverse()



        //* golden cross accrued
        if ((lastHistory.inds.ma.ka.s < lastHistory.inds.ma.ka.l
            && secondHistory.inds.ma.ka.s > secondHistory.inds.ma.ka.l)
        ) {



            await GetKlineHistory(intervals[interval].medium, {
                symbols: [symbol],
                UnConfirmed: true,
                limit: 10,
                omitIndicators: true,
                debug: true,
                end: lastHistory.k.t
            })
            const MediumFrameState = coinsMap.get(getKey(symbol, intervals[interval].medium))
            const [prevMediumFrameCandle, lastMediumFrameCandle] = MediumFrameState.slice(-2)




            if (
                lastMediumFrameCandle.k.c > lastMediumFrameCandle.k.o
                && lastMediumFrameCandle.ha.c > lastMediumFrameCandle.ha.o
                && lastMediumFrameCandle.ha.c - lastMediumFrameCandle.ha.o >
                prevMediumFrameCandle.ha.c - prevMediumFrameCandle.ha.o
                // && lastMediumFrameCandle.k.c > lastMediumFrameCandle.inds.ma.e.s
            ) {


                await GetKlineHistory(intervals[interval].high, {
                    symbols: [symbol],
                    UnConfirmed: true,
                    limit: 10,
                    omitIndicators: true,
                    end: lastHistory.k.t
                })
                const HighFrameState = coinsMap.get(getKey(symbol, intervals[interval].high))
                const [prevHighFrameCandle, lastHighFrameCandle] = HighFrameState.slice(-2)



                if (lastHighFrameCandle.ha.c > prevHighFrameCandle.ha.c
                    // lastHighFrameCandle.k.c > lastHighFrameCandle.k.o &&
                    // lastHighFrameCandle.ha.c > lastHighFrameCandle.ha.o

                ) {

                    results.push('movingAverageX_KAMA_8')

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
                if (lastHighFrameCandle.ha.c > prevHighFrameCandle.ha.c
                    && lastHighFrameCandle.ha.c - lastHighFrameCandle.ha.o >
                    prevHighFrameCandle.ha.c - prevHighFrameCandle.ha.o

                ) {

                    results.push('movingAverageX_KAMA_8B')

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