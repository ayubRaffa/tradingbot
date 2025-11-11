import { Strategies } from "tradingbot_kline/trades/types"
import { traderBoy } from "../alerts/telegram"
import { GetKlineHistory } from "../api-client"
import { coinsMap } from "../candles_Process"
// import { isVolumeSurge } from "./indicators"
import logger from "../logger"
import { CoinMapData, indicators } from "../types"
import { getKey } from "../utils"
import { computeStochRSI_Last } from "tradingbot_kline/indicators"
import { Market } from "tradingbot_kline/regime"




function isGoldenCross(symbol: string, ma: indicators["ma"], forthPrev: indicators["ma"], atr: number) {
    // if (ma.e.medium >= ma.sm.long && forthPrev.e.medium < forthPrev.sm.long) return true
    if (
        (ma.e.medium < ma.sm.long
            && ma.sm.long - ma.e.medium < atr
            && ma.e.medium - forthPrev.e.medium > atr * 0.5)
    ) {
        // traderBoy().send(` preGolderCross symbol: ${symbol}`);
        return true
    }
    return false
};
export async function movingAverageXStrategy(symbol: string, candlesHistory: CoinMapData[]): Promise<Strategies["name"]> {
    try {


        const [lastHistory, , , fifthHistory] = candlesHistory.slice(-5).reverse()
        const { indicators: { atr, ma }, kline } = lastHistory

        //* green heiken
        // eslint-disable-next-line no-constant-condition
        if (true/* heiken.close > heiken.open */) {

            //* golden cross accrued
            if (isGoldenCross(symbol, ma, fifthHistory.indicators.ma, atr)) {

                const mediumEmaList = candlesHistory.slice(-50).map(e => e.indicators.ma.e.medium)
                const longSmmaList = candlesHistory.slice(-50).map(e => e.indicators.ma.sm.long)

                let largestPoint = 0
                longSmmaList.forEach((longSmma, i) => {
                    largestPoint = Math.max(Math.abs(longSmma - mediumEmaList[i]), largestPoint)
                });

                //* filter 1
                if (largestPoint > atr * 2) {

                    const longEmaList = candlesHistory.slice(-50).map(e => e.indicators.ma.e.long)
                    largestPoint = 0
                    longEmaList.forEach((longEma, i) => {
                        largestPoint = Math.max(Math.abs(longEma - longSmmaList[i]), largestPoint)
                    });

                    if (largestPoint > atr) {
                    

                        const intervalHigh = "60" as const
                        const intervalMedium = "15" as const

                        await Promise.all([
                            GetKlineHistory(intervalHigh, { symbols: [symbol], UnConfirmed: true, limit: 200, debug: true }),
                            GetKlineHistory(intervalMedium, { symbols: [symbol], UnConfirmed: true, limit: 200, debug: true }),
                        ])


                        //* regime check
                        const keyHigh = getKey(symbol, intervalHigh)

                        const highFrameCandle = coinsMap.get(keyHigh).slice(-1)[0]

                        //* high frame atr
                        if (highFrameCandle.indicators.atr / highFrameCandle.kline.close >= 0.008) {


                            //* trend
                            if (highFrameCandle.indicators?.ma.e.Short > highFrameCandle.indicators?.ma.e.medium) {



                                const keyMedium = getKey(symbol, intervalMedium)
                                const MediumFrameCandle = coinsMap.get(keyMedium).slice(-1)[0]


                                if (MediumFrameCandle.indicators?.ma.e.Short > MediumFrameCandle.indicators?.ma.e.medium) {


                                    // const { isNoisy, noises } = Market(coinsMap.get(keyMedium).map(e => e.heiken))

                                    // traderBoy().send(`
                                    //     isNoisy : ${isNoisy}
                                    //     noises : ${noises}
                                    // ${symbol}
                                    //     `)

                                    return 'movingAverageX'

                                }

                                //             if (MediumFrameCandle.slice(-1)[0].indicators?.ma.e.Short > MediumFrameCandle.slice(-1)[0].indicators?.ma.e.medium) {


                                //                 const { signal, rsi, stochRSI } = computeStochRSI_Last(MediumFrameCandle.map(e => e.kline.close), 40, 40)

                                //                 if (rsi.slice(-20).find(e => e > 60 || e < 40)) {

                                //                     if (signal === "bullish") {



                                //                         //! match 
                                //                         return "movingAverageX"




                                //                     }
                                //                     else traderBoy().send(`
                                // mediumStockRsi : ${JSON.stringify(stochRSI)} ${symbol}`);

                                //                 }
                                //                 else traderBoy().send(`
                                // RsiList : ${rsi[rsi.length - 1]} ${symbol}
                                // rsi.length ${rsi.length}`);
                                //             }
                            }
                            // else traderBoy().send(`
                            // symbol: ${symbol}
                            // smma: ${ma.sm.long}
                            // medium > short`);

                        }
                        // else traderBoy().send(`
                        // symbol: ${symbol}
                        // smma: ${ma.sm.long}
                        // atr / close < 0.008`);


                        // else traderBoy().send(`
                        // : ${symbol}
                        // kline.close - ma.ema.medium > atr * 4 ${kline.close - ma.e.medium}
                        // atr ${atr}`);
                    }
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