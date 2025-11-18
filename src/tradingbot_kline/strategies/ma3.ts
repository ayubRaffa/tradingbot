import { Strategies } from "tradingbot_kline/trades/types"
import { traderBoy } from "../alerts/telegram"
import { GetKlineHistory } from "../api"
import { coinsMap } from "../candles_Process"
// import { isVolumeSurge } from "./indicators"
import logger from "../logger"
import { CoinMapData } from "../types"
import { getKey } from "../utils"


const intervals = {
    "1": {
        high: "60",
        medium: "15",
    },
} as const


export async function movingAverageX3Strategy(symbol: string, candlesHistory: CoinMapData[]): Promise<Strategies["name"]> {

    try {
        let failStep = ''

        const [lastHistory, , thirdHistory, , fifthHistory] = candlesHistory.slice(-5).reverse()


        //* golden cross accrued
        if (lastHistory.indicators.ma.e.s > lastHistory.indicators.ma.e.m
            && thirdHistory.indicators.ma.e.s < thirdHistory.indicators.ma.e.m
            && fifthHistory.indicators.ma.e.s < fifthHistory.indicators.ma.e.m
        ) {



            const intervalHigh = intervals["1"].high
            const intervalMedium = intervals["1"].medium

            await Promise.all([
                GetKlineHistory(intervalHigh, { symbols: [symbol], UnConfirmed: true, limit: 200, debug: true, backTest: { end:lastHistory.kline.t } }),
                GetKlineHistory(intervalMedium, { symbols: [symbol], UnConfirmed: true, limit: 200, debug: true, backTest: { end:lastHistory.kline.t } }),
            ])


            //* regime check
            const keyHigh = getKey(symbol, intervalHigh)

            const highFrameCandle = coinsMap.get(keyHigh).slice(-1)[0]

            //* high frame atr

            //todo
            if (highFrameCandle.indicators.atr / highFrameCandle.kline.c >= 0.007) {


                //* trend
                if (highFrameCandle.indicators?.ma.e.s > highFrameCandle.indicators?.ma.e.m) {



                    const keyMedium = getKey(symbol, intervalMedium)
                    const MediumFrameState = coinsMap.get(keyMedium)
                    const lastMediumFrameCandle = MediumFrameState.slice(-1)[0]


                    if (MediumFrameState.slice(-5).find(e => e.indicators.er > 0.25)) {

                        if (lastHistory.indicators.atr / lastMediumFrameCandle.indicators.atr > 0.3) {


                            return 'movingAverageX2'

                        } else failStep = "lastHistory.indicators.atr / lastMediumFrameCandle.indicators.atr > 0.3"
                    } else failStep = "er on mediumFrame"
                } else failStep = "higherFrame trend"

            } else failStep = "higherFrame atr"

        }

        console.log("failStep", failStep, symbol)

        return null

    } catch (error) {
        logger.error('Error handling movingAverageXStrategy:', error);
        console.log(candlesHistory.length, symbol)
        return null
        // traderBoy().send(`error movingAverageXStrategy: ${error.toString()}`)

    }
}
export async function movingAverageX_KAMAStrategy(symbol: string, candlesHistory: CoinMapData[]): Promise<Strategies["name"]> {

    try {
        let failStep = ''

        const [lastHistory, , thirdHistory, , fifthHistory] = candlesHistory.slice(-5).reverse()


        //* golden cross accrued
        if (lastHistory.indicators.ma.ka.s > lastHistory.indicators.ma.ka.l
            && thirdHistory.indicators.ma.ka.s < thirdHistory.indicators.ma.ka.l
            && fifthHistory.indicators.ma.ka.s < fifthHistory.indicators.ma.ka.l
        ) {



            const intervalHigh = intervals["1"].high
            const intervalMedium = intervals["1"].medium

            await Promise.all([
                GetKlineHistory(intervalHigh, { symbols: [symbol], UnConfirmed: true, limit: 200, debug: true, backTest: { end: lastHistory.kline.t } }),
                GetKlineHistory(intervalMedium, { symbols: [symbol], UnConfirmed: true, limit: 200, debug: true, backTest: { end: lastHistory.kline.t } }),
            ])


            //* regime check
            const keyHigh = getKey(symbol, intervalHigh)
            const keyMedium = getKey(symbol, intervalMedium)

            const highFrameState = coinsMap.get(keyHigh)
            const highFrameCandle = highFrameState.slice(-1)[0]

            //* high frame atr
            //todo
            if (highFrameCandle.indicators.atr / highFrameCandle.kline.c >= 0.009) {


                //* trend
                if (highFrameCandle.indicators?.ma.e.m > highFrameCandle.indicators?.ma.e.l) {

                    if (highFrameState.slice(-5).find(e => e.indicators.er > 0.20)) {


                        // const keym = getKey(symbol, intervalm)
                        const MediumFrameState = coinsMap.get(keyMedium)
                        const lastMediumFrameCandle = MediumFrameState.slice(-1)[0]


                        if (MediumFrameState.slice(-5).find(e => e.indicators.er > 0.25)) {

                            if (lastHistory.indicators.atr / lastMediumFrameCandle.indicators.atr > 0.3) {


                                return 'movingAverageX_KAMA'

                            } else failStep = "lastHistory.indicators.atr / lastMediumFrameCandle.indicators.atr > 0.3"
                        } else failStep = "er on mediumFrame"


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
            // kline.close - ma.ema.m > atr * 4 ${kline.close - ma.e.m}
            // atr ${atr}`);

            // else traderBoy().send(`largest 2 isWide: ${largestPoint > atr} ${symbol}`)


        }

        console.log("failStep", failStep, symbol, "movingAverageX_KAMA")

        return null

    } catch (error) {
        logger.error('Error handling movingAverageXStrategy:', error);
        console.log(candlesHistory.length, symbol)
        return null
        // traderBoy().send(`error movingAverageXStrategy: ${error.toString()}`)

    }
}