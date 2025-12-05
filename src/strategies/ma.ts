import { Strategies } from "trades/types"
import { GetKlineHistory } from "../api"
import { coinsMap } from "../candles_Process"
import { InstrumentsState } from "../types"
import { getKey } from "../utils"
import { BOT_CONFIG, intervals } from "config"






export async function movingAverage_Kama2Strategy(symbol: string, candlesHistory: InstrumentsState[]): Promise<Strategies["name"]> {

    try {



        const [lastHistory, secondHistory] = candlesHistory.slice(-7).reverse()

        // if (
        //     // lastHistory.heiken.c > secondHistory.heiken.c
        //     nextHistory.heiken.c > lastHistory.heiken.c
        //     && next2.heiken.c > nextHistory.heiken.c
        //     // && nextHistory.heiken.c - nextHistory.heiken.o > lastHistory.heiken.c - lastHistory.heiken.o
        // ) {


        //* golden cross accrued
        if ((lastHistory.indicators.ma.ka.s < lastHistory.indicators.ma.ka.l
            && secondHistory.indicators.ma.ka.s > secondHistory.indicators.ma.ka.l)
        ) {


            // if (candlesHistory.slice(-3).find(e => e.indicators.er35 > 0.6)) {

            // if (largestPoint > lastHistory.indicators.atr * 2) {



            await GetKlineHistory(intervals[BOT_CONFIG.KLINE_INTERVAL].medium, {
                symbols: [symbol],
                UnConfirmed: true,
                limit: 10,
                omitIndicators: true,
                debug: true,
                end: lastHistory.kline.t
            })
            const MediumFrameState = coinsMap.get(getKey(symbol, intervals[BOT_CONFIG.KLINE_INTERVAL].medium))
            const [prevMediumFrameCandle, lastMediumFrameCandle] = MediumFrameState.slice(-2)
            if (
                lastMediumFrameCandle.kline.c > lastMediumFrameCandle.kline.o
                && lastMediumFrameCandle.heiken.c > lastMediumFrameCandle.heiken.o
                && prevMediumFrameCandle.heiken.c > prevMediumFrameCandle.heiken.o
                && lastMediumFrameCandle.heiken.c - lastMediumFrameCandle.heiken.o >
                prevMediumFrameCandle.heiken.c - prevMediumFrameCandle.heiken.o
            ) {

                await GetKlineHistory(intervals[BOT_CONFIG.KLINE_INTERVAL].high, {
                    symbols: [symbol],
                    UnConfirmed: true,
                    limit: 10,
                    omitIndicators: true,
                    debug: true,
                    end: lastHistory.kline.t
                })
                const HighFrameState = coinsMap.get(getKey(symbol, intervals[BOT_CONFIG.KLINE_INTERVAL].high))
                const [prevHighFrameCandle, lastHighFrameCandle] = HighFrameState.slice(-2)
                if (lastHighFrameCandle.heiken.c > prevHighFrameCandle.heiken.c
                    // lastHighFrameCandle.kline.c > lastHighFrameCandle.kline.o &&
                    // lastHighFrameCandle.heiken.c > lastHighFrameCandle.heiken.o

                ) {

                    return 'movingAverageX_KAMA'
                }
                // }

            }

            // }
            // }

        }

        // if (failStep) {
        //     console.log("failStep", failStep, symbol, "movingAverageX_KAMA")
        // }

        return null

    } catch (error) {
        console.error('Error handling movingAverageXStrategy:', error);
        // console.log(candlesHistory.length, symbol)
        return null
        // traderBoy().send(`error movingAverageXStrategy: ${error.toString()}`)

    }
}
