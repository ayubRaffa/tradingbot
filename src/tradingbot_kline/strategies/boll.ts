import { traderBoy } from "tradingbot_kline/alerts/telegram";
import { GetKlineHistory } from "tradingbot_kline/api-client";
import { coinsMap } from "tradingbot_kline/candles_Process";
import { Strategies } from "tradingbot_kline/trades/types";
import { CoinMapData } from "tradingbot_kline/types";
import { getKey } from "tradingbot_kline/utils";



export async function oversoldStrategy(symbol: string, candlesHistory: CoinMapData[]): Promise<Strategies["name"]> {
    try {

        const [{ indicators: { atr, band }, kline, heiken }, firstCandle] = candlesHistory.slice(-2)

        if (firstCandle.heiken.close > heiken.close && firstCandle.heiken.close > firstCandle.heiken.open) {
            if (firstCandle.heiken.close > band.lower && heiken.low < band.lower) {

                const vwmaList = candlesHistory.slice(-30).map(e => e.indicators.band.sma)
                const emaList = candlesHistory.slice(-30).map(e => e.indicators.ma.e.long)

                let largestPoint = 0
                emaList.forEach((ema, i) => {
                    largestPoint = Math.max(Math.abs(ema - vwmaList[i]), largestPoint)
                });

                if (largestPoint > atr * 2.5) {

                    const intervalHigh = "30" as const

                    await Promise.all([
                        GetKlineHistory(intervalHigh, { symbols: [symbol], UnConfirmed: true, limit: 200, debug: true }),
                        // GetKlineHistory(intervalMedium, { symbols: [symbol], UnConfirmed: true, limit: 200, debug: true }),
                    ])


                    //* regime check
                    const keyHigh = getKey(symbol, intervalHigh)

                    const highFrameCandle = coinsMap.get(keyHigh).slice(-1)[0]

                    if (highFrameCandle.indicators?.ma.e.Short > highFrameCandle.indicators?.ma.e.medium) {
                        if (highFrameCandle.indicators.atr / highFrameCandle.kline.close >= 0.008) {

                            traderBoy().send(`
                            oversold
                            band :${JSON.stringify(band)}
                            
                            symbol: ${symbol}`);
                            return 'oversold'
                        }
                    }

                } else traderBoy().send(`
              ${symbol}
               largestPoint to price: ${largestPoint / kline.close * 100} `);
            }
        }

        return null

    } catch (error) {
        traderBoy().send(`error movingAverageXStrategy: ${error.toString()}`)
    }
}