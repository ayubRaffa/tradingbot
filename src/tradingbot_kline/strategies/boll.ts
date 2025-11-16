import { traderBoy } from "tradingbot_kline/alerts/telegram";
import { GetKlineHistory } from "tradingbot_kline/api";
import { coinsMap } from "tradingbot_kline/candles_Process";
import { Strategies } from "tradingbot_kline/trades/types";
import { CoinMapData } from "tradingbot_kline/types";
import { getKey } from "tradingbot_kline/utils";



export async function oversoldStrategy(symbol: string, candlesHistory: CoinMapData[], start?: number): Promise<Strategies["name"]> {

    const [{ indicators: { atr, band }, kline, heiken }, , firstCandle] = candlesHistory.slice(-3)

    try {
        if (firstCandle.heiken.c > heiken.c && firstCandle.heiken.c > firstCandle.heiken.o) {
            if (firstCandle.heiken.c > band.lower && heiken.o < band.lower) {

                const vwmaList = candlesHistory.slice(-30).map(e => e.indicators.band.sma)
                const emaList = candlesHistory.slice(-30).map(e => e.indicators.ma.e.long)

                let largestPoint = 0
                emaList.forEach((ema, i) => {
                    largestPoint = Math.max(Math.abs(ema - vwmaList[i]), largestPoint)
                });

                if (largestPoint > atr * 2) {

                    const intervalHigh = "60" as const

                    await Promise.all([
                        GetKlineHistory(intervalHigh, { symbols: [symbol], UnConfirmed: true, limit: 200, debug: true, backTest: { start: start - 200 * 60 * 1000 } }),
                        // GetKlineHistory(intervalMedium, { symbols: [symbol], UnConfirmed: true, limit: 200, debug: true }),
                    ])


                    //* regime check
                    const keyHigh = getKey(symbol, intervalHigh)

                    const highFrameCandle = coinsMap.get(keyHigh).slice(-1)[0]

                    if (highFrameCandle.indicators?.ma.e.short > highFrameCandle.indicators?.ma.e.long) {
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