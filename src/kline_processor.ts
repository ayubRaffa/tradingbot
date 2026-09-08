import { getInterval, IntervalToMinutes } from './utils';
import { TradeAtBybit } from './trades/bybit/trading';
import { traderBoy } from './alerts/telegram';
import { assetStore } from 'candles_Process';
import { BINANCE_INTERVALS } from 'config';
import { HighATR_Strategy } from 'strategies/highAtr';
import { TradeAtBinance } from 'trades/binance/trading';
// import { MA_Strategy } from 'strategies/ma';


export function AnalyzeKline(intervals: string[]) {
  console.log("🚀 ~ AnalyzeKline ~ intervals:", intervals)
  try {

    const keysArray = Array.from(assetStore.keys())
      .filter((key) => {
        return intervals.includes(getInterval(key));
      }
      )
      .sort((a, b) =>
        IntervalToMinutes(getInterval(b)) - IntervalToMinutes(getInterval(a))
      )

    console.log("🚀 ~ keysArray.length:", keysArray.length)


    for (const key of keysArray) {
      const candleHistory = assetStore.get(key)

      const match = HighATR_Strategy(key, candleHistory)

      // if (!isBinance d&& !match) match = await MA_Strategy(key, candleHistory)

      const isBinance = BINANCE_INTERVALS.includes(getInterval(key)) ||
        key.includes('@')

      if (match) {
        traderBoy().send(`match ${match.s} ${match.r} , ${key}`)

        //! trades
        if (isBinance) TradeAtBinance(key, match.s, match.r, match.matchingCandle)
        else
          TradeAtBybit(key, match.s, match.r, match.matchingCandle)
      }

    }





  } catch (error) {
    traderBoy().send(`error at analyze kline ${error?.message}`)
  }
}


