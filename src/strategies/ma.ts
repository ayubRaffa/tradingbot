import { Strategies } from "trades/types"
import { GetKlineHistory } from "../api"
import { coinsMap } from "../candles_Process"
// import { isVolumeSurge } from "./indicators"
import logger from "../alerts/logger"
import { CoinMapData } from "../types"
import { getKey } from "../utils"
import { BOT_CONFIG, intervals } from "config"




export async function movingAverage_Kama2Strategy(symbol: string, candlesHistory: CoinMapData[]): Promise<Strategies["name"]> {

    try {

        const [next2, nextHistory, lastHistory, secondHistory,] = candlesHistory.slice(-7).reverse()

        if (lastHistory.heiken.c > lastHistory.heiken.o
            && nextHistory.heiken.c > lastHistory.heiken.c
            && next2.heiken.c > nextHistory.heiken.c
            // && nextHistory.heiken.c - nextHistory.heiken.o > lastHistory.heiken.c - lastHistory.heiken.o
        ) {


            //* golden cross accrued
            if (lastHistory.indicators.ma.ka.s < lastHistory.indicators.ma.ka.l
                && secondHistory.indicators.ma.ka.s > secondHistory.indicators.ma.ka.l
            ) {

                const mediumEmaList = candlesHistory.slice(-15).map(e => e.indicators.ma.e.m)
                const longEmaList = candlesHistory.slice(-15).map(e => e.indicators.ma.e.l)

                let largestPoint = 0
                longEmaList.forEach((longEma, i) => {
                    largestPoint = Math.max(Math.abs(longEma - mediumEmaList[i]), largestPoint)
                });

                // if (candlesHistory.slice(-7).find(e => e.indicators.er35 > 0.3)) {

                // if (largestPoint > lastHistory.indicators.atr * 2) {



                await GetKlineHistory(intervals[BOT_CONFIG.KLINE_INTERVAL].high, { symbols: [symbol], UnConfirmed: true, limit: 100, debug: true, backTest: { end: lastHistory.kline.t } })
                const MediumFrameState = coinsMap.get(getKey(symbol, intervals[BOT_CONFIG.KLINE_INTERVAL].high))
                const [prevMediumFrameCandle, lastMediumFrameCandle] = MediumFrameState.slice(-2)
                if (
                    lastMediumFrameCandle.heiken.c > lastMediumFrameCandle.heiken.o
                    && lastMediumFrameCandle.kline.c > lastMediumFrameCandle.kline.o
                    && prevMediumFrameCandle.heiken.c > prevMediumFrameCandle.heiken.o
                    && lastMediumFrameCandle.heiken.c - lastMediumFrameCandle.heiken.o >
                    prevMediumFrameCandle.heiken.c - prevMediumFrameCandle.heiken.o
                ) {



                    return 'movingAverageX_KAMA'
                }


                // }
                // }
            }

        }

        // if (failStep) {
        //     console.log("failStep", failStep, symbol, "movingAverageX_KAMA")
        // }

        return null

    } catch (error) {
        logger.error('Error handling movingAverageXStrategy:', error);
        console.log(candlesHistory.length, symbol)
        return null
        // traderBoy().send(`error movingAverageXStrategy: ${error.toString()}`)

    }
}
// export async function movingAverageX_KAMAStrategy(symbol: string, candlesHistory: CoinMapData[]): Promise<Strategies["name"]> {

//     try {

//         const [lastHistory, thirdHistory] = candlesHistory.slice(-5).reverse()

//         if (lastHistory.heiken.c < lastHistory.heiken.o) return
//         //* golden cross accrued
//         if (lastHistory.indicators.ma.ka.s > lastHistory.indicators.ma.ka.l
//             && thirdHistory.indicators.ma.ka.s < thirdHistory.indicators.ma.ka.l
//             // && fifthHistory.indicators.ma.ka.s < fifthHistory.indicators.ma.ka.l
//         ) {

//             const mediumEmaList = candlesHistory.slice(-15).map(e => e.indicators.ma.e.m)
//             const longEmaList = candlesHistory.slice(-15).map(e => e.indicators.ma.e.l)

//             let largestPoint = 0
//             longEmaList.forEach((longEma, i) => {
//                 largestPoint = Math.max(Math.abs(longEma - mediumEmaList[i]), largestPoint)
//             });



//             // //* regime check
//             // await GetKlineHistory(intervals[BOT_CONFIG.KLINE_INTERVAL].medium, { symbols: [symbol], UnConfirmed: true, limit: 200, debug: true, backTest: { end: lastHistory.kline.t } })

//             // const highFrameState = coinsMap.get(getKey(symbol, intervals[BOT_CONFIG.KLINE_INTERVAL].medium))
//             // const highFrameCandle = highFrameState.slice(-1)[0]


//             // if (highFrameCandle.indicators?.ma.e.m > highFrameCandle.indicators?.ma.e.l) {

//             // if (highFrameState.slice(-5).find(e => e.indicators.er > 0.3)) {





//             if (candlesHistory.slice(-7).find(e => e.indicators.er35 > 0.6)) {

//                 //     // if (lastMediumFrameCandle.indicators.fdi < 1.5) {


//                 //     // if (lastHistory.indicators.atr / highFrameState.slice(-1)[0].indicators.atr > 0.3) {

//                 if (largestPoint > lastHistory.indicators.atr * 3) {
//                     await GetKlineHistory(intervals[BOT_CONFIG.KLINE_INTERVAL].high, { symbols: [symbol], UnConfirmed: true, limit: 100, debug: true, backTest: { end: lastHistory.kline.t } })
//                     const MediumFrameState = coinsMap.get(getKey(symbol, intervals[BOT_CONFIG.KLINE_INTERVAL].high))
//                     const [prevMediumFrameCandle, lastMediumFrameCandle] = MediumFrameState.slice(-2)
//                     if (
//                         lastMediumFrameCandle.heiken.c > lastMediumFrameCandle.heiken.o
//                         // && lastMediumFrameCandle.kline.c > lastMediumFrameCandle.kline.o
//                         && prevMediumFrameCandle.heiken.c > prevMediumFrameCandle.heiken.o
//                         // && lastMediumFrameCandle.heiken.c - lastMediumFrameCandle.heiken.o >
//                         // prevMediumFrameCandle.heiken.c - prevMediumFrameCandle.heiken.o
//                     ) {


//                         return 'movingAverageX_KAMA'
//                     }
//                 }

//                 // } else failStep = "lastHistory.indicators.atr / lastMediumFrameCandle.indicators.atr > 0.3"

//             }

//             // }

//             // } else failStep = "highFrameState er"

//             // } else failStep = "highframe trend"



//         }

//         // if (failStep) {
//         //     console.log("failStep", failStep, symbol, "movingAverageX_KAMA")
//         // }

//         return null

//     } catch (error) {
//         logger.error('Error handling movingAverageXStrategy:', error);
//         console.log(candlesHistory.length, symbol)
//         return null
//         // traderBoy().send(`error movingAverageXStrategy: ${error.toString()}`)

//     }
// }