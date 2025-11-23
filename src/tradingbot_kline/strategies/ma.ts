import { Strategies } from "tradingbot_kline/trades/types"
import { traderBoy } from "../alerts/telegram"
import { GetKlineHistory } from "../api"
import { coinsMap } from "../candles_Process"
// import { isVolumeSurge } from "./indicators"
import logger from "../logger"
import { CoinMapData } from "../types"
import { getKey } from "../utils"
import { BOT_CONFIG, intervals } from "tradingbot_kline/config"
import { Market } from "tradingbot_kline/regime"



export async function movingAverageX2Strategy(symbol: string, candlesHistory: CoinMapData[]): Promise<Strategies["name"]> {
    try {


        const [lastHistory, , thirdHistory] = candlesHistory.slice(-5).reverse()
        const { indicators: { atr, ma }, kline } = lastHistory


        //* golden cross accrued
        if (ma.e.s > ma.e.m && thirdHistory.indicators.ma.e.s < thirdHistory.indicators.ma.e.m) {

            const mediumEmaList = candlesHistory.slice(-25).map(e => e.indicators.ma.e.m)
            const longEmaList = candlesHistory.slice(-25).map(e => e.indicators.ma.e.l)

            let largestPoint = 0
            longEmaList.forEach((longEma, i) => {
                largestPoint = Math.max(Math.abs(longEma - mediumEmaList[i]), largestPoint)
            });

            //* filter 1
            if (largestPoint > atr * 2) {

                const mediumEmaList = candlesHistory.slice(-15).map(e => e.indicators.ma.e.m)
                const shortEmaList = candlesHistory.slice(-15).map(e => e.indicators.ma.e.s)

                largestPoint = 0
                shortEmaList.forEach((shortEma, i) => {
                    largestPoint = Math.max(Math.abs(shortEma - mediumEmaList[i]), largestPoint)
                });

                if (largestPoint > atr * 1.5) {
                    const intervalHigh = "30" as const
                    const intervalMedium = "15" as const

                    await Promise.all([
                        GetKlineHistory(intervalHigh, { symbols: [symbol], UnConfirmed: true, limit: 200, debug: true }),
                        GetKlineHistory(intervalMedium, { symbols: [symbol], UnConfirmed: true, limit: 200, debug: true }),
                    ])


                    //* regime check
                    const keyHigh = getKey(symbol, intervalHigh)

                    const highFrameCandle = coinsMap.get(keyHigh).slice(-1)[0]

                    //* high frame atr
                    if (highFrameCandle.indicators.atr / highFrameCandle.kline.c >= 0.007) {


                        //* trend
                        if (highFrameCandle.indicators?.ma.e.s > highFrameCandle.indicators?.ma.e.m) {



                            const keyMedium = getKey(symbol, intervalMedium)
                            const MediumFrameCandle = coinsMap.get(keyMedium)

                            const { isNoisy, noises } = Market(MediumFrameCandle.map(e => e.heiken))


                            if (!isNoisy) {


                                return 'movingAverageX2'

                            }
                            // else traderBoy().send(`symbol: ${symbol}
                            //             ${noises}`);



                        }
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
                // else traderBoy().send(`
                //  ${symbol}
                //   largestPoint to price: ${largestPoint / kline.close * 100} `);

            }
        }


        return null

    } catch (error) {
        logger.error('Error handling movingAverageXStrategy:', error);
        traderBoy().send(`error movingAverageXStrategy: ${error.toString()}`)
    }
}

export async function movingAverageX3Strategy(symbol: string, candlesHistory: CoinMapData[]): Promise<Strategies["name"]> {

    try {
        let failStep = ''

        const [lastHistory, , thirdHistory, , fifthHistory] = candlesHistory.slice(-5).reverse()


        //* golden cross accrued
        if (lastHistory.indicators.ma.e.s > lastHistory.indicators.ma.e.m
            && thirdHistory.indicators.ma.e.s < thirdHistory.indicators.ma.e.m
            && fifthHistory.indicators.ma.e.s < fifthHistory.indicators.ma.e.m
        ) {



            await GetKlineHistory(intervals[BOT_CONFIG.KLINE_INTERVAL].high, { symbols: [symbol], UnConfirmed: true, limit: 200, debug: true, backTest: { end: lastHistory.kline.t } })

            const highFrameCandle = coinsMap.get(getKey(symbol, intervals[BOT_CONFIG.KLINE_INTERVAL].high)).slice(-1)[0]



            if (highFrameCandle.indicators?.ma.e.s > highFrameCandle.indicators?.ma.e.m) {


                await GetKlineHistory(intervals[BOT_CONFIG.KLINE_INTERVAL].medium, { symbols: [symbol], UnConfirmed: true, limit: 200, debug: true, backTest: { end: lastHistory.kline.t } })

                const MediumFrameState = coinsMap.get(getKey(symbol, intervals[BOT_CONFIG.KLINE_INTERVAL].medium))
                const lastMediumFrameCandle = MediumFrameState.slice(-1)[0]


                if (MediumFrameState.slice(-5).find(e => e.indicators.er > 0.25)) {

                    if (lastHistory.indicators.atr / lastMediumFrameCandle.indicators.atr > 0.3) {


                        return 'movingAverageX2'

                    } else failStep = "lastHistory.indicators.atr / lastMediumFrameCandle.indicators.atr > 0.3"
                } else failStep = "er on mediumFrame"
            } else failStep = "higherFrame trend"



        }

        // if (failStep)
        //     console.log("failStep", failStep, symbol)

        return null

    } catch (error) {
        logger.error('Error handling movingAverageXStrategy: 3', error);
        return null
        // traderBoy().send(`error movingAverageXStrategy: ${error.toString()}`)

    }
}
export async function movingAverageX_KAMAStrategy(symbol: string, candlesHistory: CoinMapData[]): Promise<Strategies["name"]> {

    try {

        const [lastHistory, thirdHistory] = candlesHistory.slice(-5).reverse()

        if (lastHistory.heiken.c < lastHistory.heiken.o) return
        //* golden cross accrued
        if (lastHistory.indicators.ma.ka.s > lastHistory.indicators.ma.ka.l
            && thirdHistory.indicators.ma.ka.s < thirdHistory.indicators.ma.ka.l
            // && fifthHistory.indicators.ma.ka.s < fifthHistory.indicators.ma.ka.l
        ) {

            const mediumEmaList = candlesHistory.slice(-15).map(e => e.indicators.ma.e.m)
            const longEmaList = candlesHistory.slice(-15).map(e => e.indicators.ma.e.l)

            let largestPoint = 0
            longEmaList.forEach((longEma, i) => {
                largestPoint = Math.max(Math.abs(longEma - mediumEmaList[i]), largestPoint)
            });



            // //* regime check
            // await GetKlineHistory(intervals[BOT_CONFIG.KLINE_INTERVAL].medium, { symbols: [symbol], UnConfirmed: true, limit: 200, debug: true, backTest: { end: lastHistory.kline.t } })

            // const highFrameState = coinsMap.get(getKey(symbol, intervals[BOT_CONFIG.KLINE_INTERVAL].medium))
            // const highFrameCandle = highFrameState.slice(-1)[0]


            // if (highFrameCandle.indicators?.ma.e.m > highFrameCandle.indicators?.ma.e.l) {

            // if (highFrameState.slice(-5).find(e => e.indicators.er > 0.3)) {





            if (candlesHistory.slice(-7).find(e => e.indicators.er35 > 0.6)) {

                //     // if (lastMediumFrameCandle.indicators.fdi < 1.5) {


                //     // if (lastHistory.indicators.atr / highFrameState.slice(-1)[0].indicators.atr > 0.3) {

                if (largestPoint > lastHistory.indicators.atr * 3) {
                    await GetKlineHistory(intervals[BOT_CONFIG.KLINE_INTERVAL].high, { symbols: [symbol], UnConfirmed: true, limit: 100, debug: true, backTest: { end: lastHistory.kline.t } })
                    const MediumFrameState = coinsMap.get(getKey(symbol, intervals[BOT_CONFIG.KLINE_INTERVAL].high))
                    const [prevMediumFrameCandle, lastMediumFrameCandle] = MediumFrameState.slice(-2)
                    if (
                        lastMediumFrameCandle.heiken.c > lastMediumFrameCandle.heiken.o
                        // && lastMediumFrameCandle.kline.c > lastMediumFrameCandle.kline.o
                        && prevMediumFrameCandle.heiken.c > prevMediumFrameCandle.heiken.o
                        // && lastMediumFrameCandle.heiken.c - lastMediumFrameCandle.heiken.o >
                        // prevMediumFrameCandle.heiken.c - prevMediumFrameCandle.heiken.o
                    ) {


                        return 'movingAverageX_KAMA'
                    }
                }

                // } else failStep = "lastHistory.indicators.atr / lastMediumFrameCandle.indicators.atr > 0.3"

            }

            // }

            // } else failStep = "highFrameState er"

            // } else failStep = "highframe trend"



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