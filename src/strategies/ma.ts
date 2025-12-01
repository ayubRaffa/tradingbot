import { Strategies } from "trades/types"
import { GetKlineHistory } from "../api"
import { coinsMap } from "../candles_Process"
import { InstrumentsState } from "../types"
import { getKey } from "../utils"
import { BOT_CONFIG, intervals } from "config"




// export async function Kama_ErStrategy(symbol: string, candlesHistory: InstrumentsState[]): Promise<Strategies["name"]> {

//     try {

//         const [next2, nextHistory, lastHistory, secondHistory,] = candlesHistory.slice(-7).reverse()

//         if (lastHistory.heiken.c > secondHistory.heiken.c
//             && nextHistory.heiken.c > lastHistory.heiken.c
//             && next2.heiken.c > nextHistory.heiken.c
//             // && nextHistory.heiken.c - nextHistory.heiken.o > lastHistory.heiken.c - lastHistory.heiken.o
//         ) {


//             //* golden cross accrued
//             if ((lastHistory.indicators.ma.ka.s < lastHistory.indicators.ma.ka.l
//                 && secondHistory.indicators.ma.ka.s > secondHistory.indicators.ma.ka.l)
//                 ||
//                 (lastHistory.indicators.ma.ka.s > lastHistory.indicators.ma.ka.l
//                     && secondHistory.indicators.ma.ka.s < secondHistory.indicators.ma.ka.l)
//             ) {

//                 // const mediumEmaList = candlesHistory.slice(-15).map(e => e.indicators.ma.e.m)
//                 // const longEmaList = candlesHistory.slice(-15).map(e => e.indicators.ma.e.l)

//                 // let largestPoint = 0
//                 // longEmaList.forEach((longEma, i) => {
//                 //     largestPoint = Math.max(Math.abs(longEma - mediumEmaList[i]), largestPoint)
//                 // });

//                 if (candlesHistory.slice(-3).find(e => e.indicators.er35 > 0.5)) {

//                     // if (largestPoint > lastHistory.indicators.atr * 2) {



//                     await GetKlineHistory(intervals[BOT_CONFIG.KLINE_INTERVAL].high, { symbols: [symbol], UnConfirmed: true, limit: 100, debug: true, backTest: { end: lastHistory.kline.t } })
//                     const MediumFrameState = coinsMap.get(getKey(symbol, intervals[BOT_CONFIG.KLINE_INTERVAL].high))
//                     const [prevMediumFrameCandle, lastMediumFrameCandle] = MediumFrameState.slice(-2)
//                     if (
//                         lastMediumFrameCandle.heiken.c > lastMediumFrameCandle.heiken.o
//                         && lastMediumFrameCandle.kline.c > lastMediumFrameCandle.kline.o
//                         && prevMediumFrameCandle.heiken.c > prevMediumFrameCandle.heiken.o
//                         && lastMediumFrameCandle.heiken.c - lastMediumFrameCandle.heiken.o >
//                         prevMediumFrameCandle.heiken.c - prevMediumFrameCandle.heiken.o
//                     ) {



//                         return 'oversold'
//                     }


//                 }
//                 // }
//             }

//         }

//         // if (failStep) {
//         //     console.log("failStep", failStep, symbol, "movingAverageX_KAMA")
//         // }

//         return null

//     } catch (error) {
//         console.error('Error handling movingAverageXStrategy:', error);
//         console.log(candlesHistory.length, symbol)
//         return null
//         // traderBoy().send(`error movingAverageXStrategy: ${error.toString()}`)

//     }
// }


export async function ErStrategy(symbol: string, candlesHistory: InstrumentsState[]): Promise<Strategies["name"]> {

    try {


        let failStep = ""

        const [next2, nextHistory, lastHistory, secondHistory, third, forth] = candlesHistory.slice(-7).reverse()


        if (
            forth.heiken.c > third.heiken.c
            && third.heiken.c > secondHistory.heiken.c
            && secondHistory.heiken.c > lastHistory.heiken.c
            && nextHistory.heiken.c > lastHistory.heiken.c
            && next2.heiken.c > nextHistory.heiken.c
            && next2.heiken.c - next2.heiken.o > nextHistory.heiken.c - nextHistory.heiken.o
        ) {


            //* golden cross accrued
            // if ((lastHistory.indicators.ma.ka.s < lastHistory.indicators.ma.ka.l
            //     && secondHistory.indicators.ma.ka.s > secondHistory.indicators.ma.ka.l)
            // ) {

            // const mediumEmaList = candlesHistory.slice(-15).map(e => e.indicators.ma.e.m)
            // const longEmaList = candlesHistory.slice(-15).map(e => e.indicators.ma.e.l)

            // let largestPoint = 0
            // longEmaList.forEach((longEma, i) => {
            //     largestPoint = Math.max(Math.abs(longEma - mediumEmaList[i]), largestPoint)
            // });

            if (candlesHistory.slice(-5).find(e => e.indicators.er50 > 0.6)) {

                // if (largestPoint > lastHistory.indicators.atr * 2) {



                await GetKlineHistory(intervals[BOT_CONFIG.KLINE_INTERVAL].high, { symbols: [symbol], UnConfirmed: true, limit: 100, debug: true, backTest: { end: lastHistory.kline.t } })
                const MediumFrameState = coinsMap.get(getKey(symbol, intervals[BOT_CONFIG.KLINE_INTERVAL].high))
                const [ThirdM, prevMediumFrameCandle, lastMediumFrameCandle] = MediumFrameState.slice(-3)
                if (
                    lastMediumFrameCandle.heiken.c > lastMediumFrameCandle.heiken.o
                    && lastMediumFrameCandle.kline.c > lastMediumFrameCandle.kline.o
                    && prevMediumFrameCandle.heiken.c > prevMediumFrameCandle.heiken.o
                    && prevMediumFrameCandle.heiken.c - prevMediumFrameCandle.heiken.o >
                    ThirdM.heiken.c - ThirdM.heiken.o
                    && lastMediumFrameCandle.heiken.c - lastMediumFrameCandle.heiken.o <
                    prevMediumFrameCandle.heiken.c - prevMediumFrameCandle.heiken.o
                ) {



                    return 'Er'
                    // }


                } else failStep = "higher frame "
                // }
            }

        }

        // if (failStep) {
        //     console.log("failStep", failStep, symbol, "movingAverageX_KAMA")
        // }

        return null

    } catch (error) {
        console.error('Error handling movingAverageXStrategy:', error);
        console.log(candlesHistory.length, symbol)
        return null
        // traderBoy().send(`error movingAverageXStrategy: ${error.toString()}`)

    }
}
export async function movingAverage_Kama2Strategy(symbol: string, candlesHistory: InstrumentsState[]): Promise<Strategies["name"]> {

    try {


        let failStep = ""

        const [next2, nextHistory, lastHistory, secondHistory,] = candlesHistory.slice(-7).reverse()

        if (lastHistory.heiken.c > secondHistory.heiken.c
            && nextHistory.heiken.c > lastHistory.heiken.c
            && next2.heiken.c > nextHistory.heiken.c
            // && nextHistory.heiken.c - nextHistory.heiken.o > lastHistory.heiken.c - lastHistory.heiken.o
        ) {


            //* golden cross accrued
            if ((lastHistory.indicators.ma.ka.s < lastHistory.indicators.ma.ka.l
                && secondHistory.indicators.ma.ka.s > secondHistory.indicators.ma.ka.l)
            ) {

                // const mediumEmaList = candlesHistory.slice(-15).map(e => e.indicators.ma.e.m)
                // const longEmaList = candlesHistory.slice(-15).map(e => e.indicators.ma.e.l)

                // let largestPoint = 0
                // longEmaList.forEach((longEma, i) => {
                //     largestPoint = Math.max(Math.abs(longEma - mediumEmaList[i]), largestPoint)
                // });

                // if (candlesHistory.slice(-5).find(e => e.indicators.er35 > 0.5)) {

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
                    // }


                } else failStep = "higher frame "
                // }
            }

        }

        // if (failStep) {
        //     console.log("failStep", failStep, symbol, "movingAverageX_KAMA")
        // }

        return null

    } catch (error) {
        console.error('Error handling movingAverageXStrategy:', error);
        console.log(candlesHistory.length, symbol)
        return null
        // traderBoy().send(`error movingAverageXStrategy: ${error.toString()}`)

    }
}
