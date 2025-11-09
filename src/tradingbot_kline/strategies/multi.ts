import { Strategies } from "tradingbot_kline/trades/types"
import { traderBoy } from "../alerts/telegram"
import { GetKlineHistory } from "../api-client"
import { coinsMap } from "../candles_Process"
// import { isVolumeSurge } from "./indicators"
import logger from "../logger"
import { CoinMapData, indicators } from "../types"
import { getKey } from "../utils"
import { computeStochRSI_Last } from "tradingbot_kline/indicators"
import { analyzeMASmooth } from "tradingbot_kline/regime"




function isGoldenCross(symbol: string, ma: indicators["ma"], forthPrev: indicators["ma"], atr: number) {
    if (ma.e.medium >= ma.sm.long && forthPrev.e.medium < forthPrev.sm.long) return true
    if (
        (ma.e.medium < ma.sm.long && ma.sm.long - ma.e.medium < atr && ma.e.medium - forthPrev.e.medium > atr * 0.6)
    ) {
        traderBoy().send(` preGolderCross symbol: ${symbol}`);
        return true
    }
    return false
};
export async function movingAverageXStrategy(symbol: string, candlesHistory: CoinMapData[]): Promise<Strategies["name"]> {
    try {


        const [lastHistory, , fifthHistory] = candlesHistory.slice().reverse()
        const { indicators: { atr, ma }, kline } = lastHistory

        const {direction,cyclePeriod,avgCurv,avgSegment,bendScore,normCurv,shape,smoothness,straightness,turns } = analyzeMASmooth(candlesHistory.map(e => e.indicators.ma.sm.long))


        return null

    } catch (error) {
        logger.error('Error handling movingAverageXStrategy:', error);
        traderBoy().send(`error movingAverageXStrategy: ${error.toString()}`)
    }
}