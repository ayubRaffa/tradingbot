import { Strategies } from "tradingbot_kline/trades/types"
import { traderBoy } from "../alerts/telegram"
import { GetKlineHistory } from "../api-client"
import { coinsMap } from "../candles_Process"
// import { isVolumeSurge } from "./indicators"
import logger from "../logger"
import { CoinMapData } from "../types"
import { getKey } from "../utils"





export async function movingAverageX3Strategy(symbol: string, candlesHistory: CoinMapData[]): Promise<Strategies["name"]> {
    try {


        const [lastHistory, , thirdHistory] = candlesHistory.slice(-5).reverse()
        const { indicators: { atr, ma, er }, kline } = lastHistory


        //* golden cross accrued
        if (ma.e.Short > ma.e.medium && thirdHistory.indicators.ma.e.Short < thirdHistory.indicators.ma.e.medium) {


            if (er > 0.3) {
                const intervalHigh = "30" as const
                const intervalMedium = "5" as const

                await Promise.all([
                    GetKlineHistory(intervalHigh, { symbols: [symbol], UnConfirmed: true, limit: 200, debug: true }),
                    GetKlineHistory(intervalMedium, { symbols: [symbol], UnConfirmed: true, limit: 200, debug: true }),
                ])


                //* regime check
                const keyHigh = getKey(symbol, intervalHigh)

                const highFrameCandle = coinsMap.get(keyHigh).slice(-1)[0]

                //* high frame atr
                if (highFrameCandle.indicators.atr / highFrameCandle.kline.close >= 0.007) {


                    //* trend
                    if (highFrameCandle.indicators?.ma.e.Short > highFrameCandle.indicators?.ma.e.medium) {



                        const keyMedium = getKey(symbol, intervalMedium)
                        const MediumFrameCandle = coinsMap.get(keyMedium).slice(-1)[0]


                        if (MediumFrameCandle.indicators.er > 0.2) {
                            return 'movingAverageX2'

                        }
                        else traderBoy().send(`
                            symbol: ${symbol}
                                er 5 : ${MediumFrameCandle.indicators.er}
                                    `);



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
            else traderBoy().send(`
             ${symbol}
              er: ${er} `);

        }


        return null

    } catch (error) {
        logger.error('Error handling movingAverageXStrategy:', error);
        traderBoy().send(`error movingAverageXStrategy: ${error.toString()}`)
    }
}