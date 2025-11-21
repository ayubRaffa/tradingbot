import { traderBoy } from "tradingbot_kline/alerts/telegram";
import { GetKlineHistory } from "tradingbot_kline/api";
import { coinsMap } from "tradingbot_kline/candles_Process";
import { BOT_CONFIG, intervals } from "tradingbot_kline/config";
import { Strategies } from "tradingbot_kline/trades/types";
import { CoinMapData } from "tradingbot_kline/types";
import { getKey } from "tradingbot_kline/utils";



export async function oversoldStrategy(symbol: string, candlesHistory: CoinMapData[]): Promise<Strategies["name"]> {

    const [{ indicators: { atr, band }, kline, heiken }, , firstCandle] = candlesHistory.slice(-3)

    try {
        if (firstCandle.heiken.c > heiken.c && firstCandle.heiken.c > firstCandle.heiken.o) {
            if (firstCandle.heiken.c > band.lower && heiken.o < band.lower) {

                const vwmaList = candlesHistory.slice(-30).map(e => e.indicators.band.sma)
                const emaList = candlesHistory.slice(-30).map(e => e.indicators.ma.e.l)

                let largestPoint = 0
                emaList.forEach((ema, i) => {
                    largestPoint = Math.max(Math.abs(ema - vwmaList[i]), largestPoint)
                });

                if (largestPoint > atr * 2) {

                    const intervalHigh = "60" as const

                    await Promise.all([
                        GetKlineHistory(intervalHigh, { symbols: [symbol], UnConfirmed: true, limit: 200, debug: true, backTest: { end: kline.t } }),
                        // GetKlineHistory(intervalMedium, { symbols: [symbol], UnConfirmed: true, limit: 200, debug: true }),
                    ])


                    //* regime check
                    const keyHigh = getKey(symbol, intervalHigh)

                    const highFrameCandle = coinsMap.get(keyHigh).slice(-1)[0]

                    if (highFrameCandle.indicators?.ma.e.sh > highFrameCandle.indicators?.ma.e.l) {
                        //todo
                        if (highFrameCandle.indicators.atr / highFrameCandle.kline.c >= 0.008) {


                            return 'oversold'
                        }
                    }

                } /* else traderBoy().send(`
              ${symbol}
               largestPoint to price: ${largestPoint / kline.close * 100} `); */
            }
        }

        return null

    } catch (error) {
        traderBoy().send(`error oversoldStrategy: ${error.toString()}`)
        return null
    }
}
export async function oversold_ErStrategy(symbol: string, candlesHistory: CoinMapData[]): Promise<Strategies["name"]> {

    const [{ indicators, kline, heiken }, , firstCandle] = candlesHistory.slice(-3)

    try {
        if (firstCandle.heiken.c > heiken.c && firstCandle.heiken.c > firstCandle.heiken.o) {
            if (firstCandle.heiken.c > indicators.band.lower && heiken.o < indicators.band.lower) {






                await GetKlineHistory(intervals[BOT_CONFIG.KLINE_INTERVAL].medium, { symbols: [symbol], UnConfirmed: true, limit: 200, debug: true, backTest: { end: kline.t } })


                const mediumFrameCandle = coinsMap.get(getKey(symbol, intervals[BOT_CONFIG.KLINE_INTERVAL].medium)).slice(-1)[0]

                if (mediumFrameCandle.indicators?.ma.e.sh > mediumFrameCandle.indicators?.ma.e.l) {


                    if (candlesHistory.slice(-3).find(e => e.indicators.er >= 0.3)) {


                        if (indicators.atr / mediumFrameCandle.indicators.atr >= 0.3) {


                            return 'oversold_Er'
                        }
                    }
                }
            }
        }

        return null

    } catch (error) {
        traderBoy().send(`error oversoldStrategy: ${error.toString()}`)
        return null
    }
}