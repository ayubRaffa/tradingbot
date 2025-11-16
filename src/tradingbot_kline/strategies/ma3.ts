import { Strategies } from "tradingbot_kline/trades/types"
import { traderBoy } from "../alerts/telegram"
import { GetKlineHistory } from "../api"
import { coinsMap } from "../candles_Process"
// import { isVolumeSurge } from "./indicators"
import logger from "../logger"
import { CoinMapData } from "../types"
import { getKey } from "../utils"





export async function movingAverageX3Strategy(symbol: string, candlesHistory: CoinMapData[], end?: number): Promise<Strategies["name"]> {

    try {
        let failStep = ''

        const [lastHistory, , thirdHistory, , fifthHistory] = candlesHistory.slice(-5).reverse()


        //* golden cross accrued
        if (lastHistory.indicators.ma.e.short > lastHistory.indicators.ma.e.medium
            && thirdHistory.indicators.ma.e.short < thirdHistory.indicators.ma.e.medium
            && fifthHistory.indicators.ma.e.short < fifthHistory.indicators.ma.e.medium
        ) {


            if (candlesHistory.slice(-7).find(e => e.indicators.er > 0.25)) {
                const intervalHigh = "30" as const
                const intervalMedium = "5" as const

                await Promise.all([
                    GetKlineHistory(intervalHigh, { symbols: [symbol], UnConfirmed: true, limit: 200, debug: true, backTest: { end } }),
                    GetKlineHistory(intervalMedium, { symbols: [symbol], UnConfirmed: true, limit: 200, debug: true, backTest: { end } }),
                ])


                //* regime check
                const keyHigh = getKey(symbol, intervalHigh)

                const highFrameCandle = coinsMap.get(keyHigh).slice(-1)[0]

                //* high frame atr
                //todo
                if (highFrameCandle.indicators.atr / highFrameCandle.kline.c >= 0.007) {


                    //* trend
                    if (highFrameCandle.indicators?.ma.e.short > highFrameCandle.indicators?.ma.e.medium) {



                        const keyMedium = getKey(symbol, intervalMedium)
                        const MediumFrameCandle = coinsMap.get(keyMedium).slice(-1)[0]


                        // if (MediumFrameCandle.indicators.er > 0.2) {
                        // 
                        // }
                        // else {
                        failStep = "mediumframe er"
                        // traderBoy().send(`
                        //     symbol: ${symbol}
                        //         er 5 : ${MediumFrameCandle.indicators.er}
                        //             `);
                        // }

                        return 'movingAverageX2'


                    } else {
                        failStep = "highframe trend"
                    }
                } else {
                    failStep = "highframe atr"
                }

                // else traderBoy().send(`
                // symbol: ${symbol}
                // smma: ${ma.sm.long}
                // atr / close < 0.008`);


                // else traderBoy().send(`
                // : ${symbol}
                // kline.close - ma.ema.medium > atr * 4 ${kline.close - ma.e.medium}
                // atr ${atr}`);

                // else traderBoy().send(`largest 2 isWide: ${largestPoint > atr} ${symbol}`)
            } else {
                failStep = "er<0.3"
                traderBoy().send(`
                    ${symbol}
                    er: ${lastHistory.indicators.er} 
                    ers : ${JSON.stringify(candlesHistory.slice(-7).map(e => e.indicators.er))}
                    
                    `);
            }

        }

        // console.log(failStep)

        return null

    } catch (error) {
        logger.error('Error handling movingAverageXStrategy:', error);
        console.log(candlesHistory.length, symbol)
        return null
        // traderBoy().send(`error movingAverageXStrategy: ${error.toString()}`)

    }
}
export async function movingAverageX_KAMAStrategy(symbol: string, candlesHistory: CoinMapData[], end?: number): Promise<Strategies["name"]> {

    try {
        let failStep = ''

        const [lastHistory, , thirdHistory, , fifthHistory] = candlesHistory.slice(-5).reverse()


        //* golden cross accrued
        if (lastHistory.indicators.ma.ka.short > lastHistory.indicators.ma.ka.long
            && thirdHistory.indicators.ma.ka.short < thirdHistory.indicators.ma.ka.long
            && fifthHistory.indicators.ma.ka.short < fifthHistory.indicators.ma.ka.long
        ) {



            const intervalHigh = "30" as const
            const intervalMedium = "5" as const

            await Promise.all([
                GetKlineHistory(intervalHigh, { symbols: [symbol], UnConfirmed: true, limit: 200, debug: true, backTest: { end } }),
                // GetKlineHistory(intervalMedium, { symbols: [symbol], UnConfirmed: true, limit: 200, debug: true, backTest: { end } }),
            ])


            //* regime check
            const keyHigh = getKey(symbol, intervalHigh)

            const highFrameState = coinsMap.get(keyHigh)
            const highFrameCandle = highFrameState.slice(-1)[0]

            //* high frame atr
            //todo
            if (highFrameCandle.indicators.atr / highFrameCandle.kline.c >= 0.007) {


                //* trend
                if (highFrameCandle.indicators?.ma.e.medium > highFrameCandle.indicators?.ma.e.long) {

                    if (highFrameState.slice(-5).find(e => e.indicators.er > 0.20)) {


                        // const keyMedium = getKey(symbol, intervalMedium)
                        // const MediumFrameCandle = coinsMap.get(keyMedium).slice(-1)[0]




                        return 'movingAverageX_KAMA'

                    }

                } else {
                    failStep = "highframe trend"
                }
            } else {
                failStep = "highframe atr"
            }

            // else traderBoy().send(`
            // symbol: ${symbol}
            // smma: ${ma.sm.long}
            // atr / close < 0.008`);


            // else traderBoy().send(`
            // : ${symbol}
            // kline.close - ma.ema.medium > atr * 4 ${kline.close - ma.e.medium}
            // atr ${atr}`);

            // else traderBoy().send(`largest 2 isWide: ${largestPoint > atr} ${symbol}`)


        }

        // console.log(failStep)

        return null

    } catch (error) {
        logger.error('Error handling movingAverageXStrategy:', error);
        console.log(candlesHistory.length, symbol)
        return null
        // traderBoy().send(`error movingAverageXStrategy: ${error.toString()}`)

    }
}