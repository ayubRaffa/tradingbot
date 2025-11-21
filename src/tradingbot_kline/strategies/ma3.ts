import { Strategies } from "tradingbot_kline/trades/types"
import { traderBoy } from "../alerts/telegram"
import { GetKlineHistory } from "../api"
import { coinsMap } from "../candles_Process"
// import { isVolumeSurge } from "./indicators"
import logger from "../logger"
import { CoinMapData } from "../types"
import { getKey } from "../utils"
import { intervals } from "tradingbot_kline/config"





export async function movingAverageX3Strategy(symbol: string, candlesHistory: CoinMapData[]): Promise<Strategies["name"]> {

    try {
        let failStep = ''

        const [lastHistory, , thirdHistory, , fifthHistory] = candlesHistory.slice(-5).reverse()


        //* golden cross accrued
        if (lastHistory.indicators.ma.e.sh > lastHistory.indicators.ma.e.m
            && thirdHistory.indicators.ma.e.sh < thirdHistory.indicators.ma.e.m
            && fifthHistory.indicators.ma.e.sh < fifthHistory.indicators.ma.e.m
        ) {


            await GetKlineHistory(intervals["1"].high, { symbols: [symbol], UnConfirmed: true, limit: 200, debug: true, backTest: { end: lastHistory.kline.t } })

            const highFrameCandle = coinsMap.get(getKey(symbol, intervals["1"].high)).slice(-1)[0]


            if (true/* highFrameCandle.indicators.atr / highFrameCandle.kline.c >= 0.007 */) {


                if (highFrameCandle.indicators?.ma.e.sh > highFrameCandle.indicators?.ma.e.m) {


                    await GetKlineHistory(intervals["1"].medium, { symbols: [symbol], UnConfirmed: true, limit: 200, debug: true, backTest: { end: lastHistory.kline.t } })

                    const MediumFrameState = coinsMap.get(getKey(symbol, intervals["1"].medium))
                    const lastMediumFrameCandle = MediumFrameState.slice(-1)[0]


                    if (MediumFrameState.slice(-5).find(e => e.indicators.er > 0.25)) {

                        if (lastHistory.indicators.atr / lastMediumFrameCandle.indicators.atr > 0.3) {


                            return 'movingAverageX2'

                        } else failStep = "lastHistory.indicators.atr / lastMediumFrameCandle.indicators.atr > 0.3"
                    } else failStep = "er on mediumFrame"
                } else failStep = "higherFrame trend"

            } else failStep = "higherFrame atr"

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
        let failStep = ''

        const [lastHistory, , thirdHistory, , fifthHistory] = candlesHistory.slice(-5).reverse()


        //* golden cross accrued
        if (lastHistory.indicators.ma.ka.sh > lastHistory.indicators.ma.ka.l
            && thirdHistory.indicators.ma.ka.sh < thirdHistory.indicators.ma.ka.l
            && fifthHistory.indicators.ma.ka.sh < fifthHistory.indicators.ma.ka.l
        ) {


            //* regime check
            await GetKlineHistory(intervals["1"].high, { symbols: [symbol], UnConfirmed: true, limit: 200, debug: true, backTest: { end: lastHistory.kline.t } })

            const highFrameState = coinsMap.get(getKey(symbol, intervals["1"].high))
            const highFrameCandle = highFrameState.slice(-1)[0]


            if (true/* highFrameCandle.indicators.atr / highFrameCandle.kline.c >= 0.009 */) {

                if (highFrameCandle.indicators?.ma.e.m > highFrameCandle.indicators?.ma.e.l) {

                    if (highFrameState.slice(-5).find(e => e.indicators.er > 0.20)) {


                        await GetKlineHistory(intervals["1"].medium, { symbols: [symbol], UnConfirmed: true, limit: 200, debug: true, backTest: { end: lastHistory.kline.t } })


                        const MediumFrameState = coinsMap.get(getKey(symbol, intervals["1"].medium))
                        const lastMediumFrameCandle = MediumFrameState.slice(-1)[0]


                        if (MediumFrameState.slice(-5).find(e => e.indicators.er > 0.25)) {

                            // if (lastMediumFrameCandle.indicators.fdi < 1.5) {


                            if (lastHistory.indicators.atr / lastMediumFrameCandle.indicators.atr > 0.3) {


                                return 'movingAverageX_KAMA'

                            } else failStep = "lastHistory.indicators.atr / lastMediumFrameCandle.indicators.atr > 0.3"

                            // } else failStep = "fdi > 1.5"

                        } else failStep = "er on mediumFrame"

                    } else failStep = "highFrameState er"

                } else failStep = "highframe trend"

            } else failStep = "highframe atr"

        }

        // if (failStep)
        //     console.log("failStep", failStep, symbol, "movingAverageX_KAMA")

        return null

    } catch (error) {
        logger.error('Error handling movingAverageXStrategy:', error);
        console.log(candlesHistory.length, symbol)
        return null
        // traderBoy().send(`error movingAverageXStrategy: ${error.toString()}`)

    }
}