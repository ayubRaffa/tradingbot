import { Strategies } from "trades/types"
import { GetKlineHistory } from "../api"
import { coinsMap } from "../candles_Process"
import { InstrumentsState } from "../types"
import { getInterval, getKey, getSymbol } from "../utils"
import { intervals } from "config"
import { traderBoy } from "alerts/telegram"



export async function KamaV2Strategy(key: string, candlesHistory: InstrumentsState[]): Promise<Strategies["name"]> {



    try {

        const [lastHistory, secondHistory] = candlesHistory.slice(-2).reverse()



        //* golden cross accrued
        if (
            (lastHistory.inds.ma.ka.s < lastHistory.inds.ma.ka.l
                && secondHistory.inds.ma.ka.s > secondHistory.inds.ma.ka.l)
        ) {



            const interval = getInterval(key)
            const symbol = getSymbol(key)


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

            if (interval !== "1")
                await traderBoy().send(`
                             match  ${key}
                        interval: ${interval}

                        medium :${medium}
                    t :${new Date(lastMediumFrameCandle.k.t)}
                        lastMediumFrameCandle.ha:${JSON.stringify(lastMediumFrameCandle.ha)}
                        prevMediumFrameCandle.ha:${JSON.stringify(prevMediumFrameCandle.ha)}

                        lastMediumFrameCandle.k:${JSON.stringify(lastMediumFrameCandle.k)}
                        prevMediumFrameCandle.k:${JSON.stringify(prevMediumFrameCandle.k)}
                        `)


            if (
                lastMediumFrameCandle.k.c > lastMediumFrameCandle.k.o
                && lastMediumFrameCandle.ha.c > lastMediumFrameCandle.ha.o
                // && lastMediumFrameCandle.ha.c - lastMediumFrameCandle.ha.o >
                // prevMediumFrameCandle.ha.c - prevMediumFrameCandle.ha.o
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

                if (interval !== "1")
                    await traderBoy().send(`
                             match  ${key}
                        interval: ${interval}


                   high: ${high}
                     t :${new Date(lastHighFrameCandle.k.t)}
                 lastHighFrameCandle.ha:${JSON.stringify(lastHighFrameCandle.ha)}
                   prevHighFrameCandle.ha:${JSON.stringify(prevHighFrameCandle.ha)}

                   lastHighFrameCandle.k:${JSON.stringify(lastHighFrameCandle.k)}
                   prevHighFrameCandle.k:${JSON.stringify(prevHighFrameCandle.k)}  `)


                if (
                    lastHighFrameCandle.k.c > lastHighFrameCandle.k.o
                    && lastHighFrameCandle.ha.c > lastHighFrameCandle.ha.o
                    // && lastHighFrameCandle.ha.c - lastHighFrameCandle.ha.o >
                    // prevHighFrameCandle.ha.c - prevHighFrameCandle.ha.o

                ) {
                    // await traderBoy().send(`
                    //          match  ${key}
                    //     interval: ${interval}

                    //     medium :${medium}
                    // t :${new Date(lastMediumFrameCandle.k.t)}
                    //     lastMediumFrameCandle.ha:${JSON.stringify(lastMediumFrameCandle.ha)}
                    //     prevMediumFrameCandle.ha:${JSON.stringify(prevMediumFrameCandle.ha)}

                    //     lastMediumFrameCandle.k:${JSON.stringify(lastMediumFrameCandle.k)}
                    //     prevMediumFrameCandle.k:${JSON.stringify(prevMediumFrameCandle.k)}


                    //     high: ${high}
                    // t :${new Date(lastHighFrameCandle.k.t)}
                    //   lastHighFrameCandle.ha:${JSON.stringify(lastHighFrameCandle.ha)}
                    //     prevHighFrameCandle.ha:${JSON.stringify(prevHighFrameCandle.ha)}

                    //     lastHighFrameCandle.k:${JSON.stringify(lastHighFrameCandle.k)}
                    //     prevHighFrameCandle.k:${JSON.stringify(prevHighFrameCandle.k)}
                    //     `)
                    return "movingAverageX_KAMA_less_87"

                }

                if (
                    lastHighFrameCandle.ha.c > prevHighFrameCandle.ha.c &&
                    lastHighFrameCandle.ha.c > lastHighFrameCandle.ha.o
                    && lastHighFrameCandle.k.h - lastHighFrameCandle.k.c
                    < lastHighFrameCandle.k.c - lastHighFrameCandle.k.o
                ) {
                    // await traderBoy().send(`
                    //          match  ${key}
                    //     interval: ${interval}

                    //     medium :${medium}
                    // t :${new Date(lastMediumFrameCandle.k.t)}
                    //     lastMediumFrameCandle.ha:${JSON.stringify(lastMediumFrameCandle.ha)}
                    //     prevMediumFrameCandle.ha:${JSON.stringify(prevMediumFrameCandle.ha)}

                    //     lastMediumFrameCandle.k:${JSON.stringify(lastMediumFrameCandle.k)}
                    //     prevMediumFrameCandle.k:${JSON.stringify(prevMediumFrameCandle.k)}


                    //     high: ${high}
                    // t :${new Date(lastHighFrameCandle.k.t)}
                    //   lastHighFrameCandle.ha:${JSON.stringify(lastHighFrameCandle.ha)}
                    //     prevHighFrameCandle.ha:${JSON.stringify(prevHighFrameCandle.ha)}

                    //     lastHighFrameCandle.k:${JSON.stringify(lastHighFrameCandle.k)}
                    //     prevHighFrameCandle.k:${JSON.stringify(prevHighFrameCandle.k)}
                    //     `)
                    return "movingAverageX_KAMA_less_8A-W"

                }


                if (lastHighFrameCandle.ha.c > prevHighFrameCandle.ha.c &&
                    lastHighFrameCandle.ha.c > lastHighFrameCandle.ha.o
                    && lastHighFrameCandle.ha.o < lastHighFrameCandle.k.c
                ) {
                    // await traderBoy().send(`
                    //          match  ${key}
                    //     interval: ${interval}

                    //     medium :${medium}
                    // t :${new Date(lastMediumFrameCandle.k.t)}
                    //     lastMediumFrameCandle.ha:${JSON.stringify(lastMediumFrameCandle.ha)}
                    //     prevMediumFrameCandle.ha:${JSON.stringify(prevMediumFrameCandle.ha)}

                    //     lastMediumFrameCandle.k:${JSON.stringify(lastMediumFrameCandle.k)}
                    //     prevMediumFrameCandle.k:${JSON.stringify(prevMediumFrameCandle.k)}


                    //     high: ${high}
                    // t :${new Date(lastHighFrameCandle.k.t)}
                    //   lastHighFrameCandle.ha:${JSON.stringify(lastHighFrameCandle.ha)}
                    //     prevHighFrameCandle.ha:${JSON.stringify(prevHighFrameCandle.ha)}

                    //     lastHighFrameCandle.k:${JSON.stringify(lastHighFrameCandle.k)}
                    //     prevHighFrameCandle.k:${JSON.stringify(prevHighFrameCandle.k)}
                    //     `)
                    return "movingAverageX_KAMA_less_8A-+"

                }
                // if (
                //     lastHighFrameCandle.k.c > lastHighFrameCandle.k.o
                //     && lastHighFrameCandle.ha.c > prevHighFrameCandle.ha.c

                // ) {

                //     return "movingAverageX_KAMA_8K"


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
