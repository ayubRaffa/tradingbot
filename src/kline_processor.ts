import { getInterval, IntervalToMinutes } from './utils';
import { TradeAtBybit } from './trades/bybit/trading';
import { traderBoy } from './alerts/telegram';
import { assetStore } from 'candles_Process';
import { BINANCE_INTERVALS } from 'config';
import { HighATR_Strategy } from 'strategies/highAtr';
import { TradeAtBinance } from 'trades/binance/trading';


export async function AnalyzeKline(intervals: string[]) {
  console.log("🚀 ~ AnalyzeKline ~ intervals:", intervals)
  try {

    const keysArray = Array.from(assetStore.keys())
      .filter((key) =>
        intervals.includes(getInterval(key))
      )
      .sort((a, b) =>
        IntervalToMinutes(getInterval(b)) - IntervalToMinutes(getInterval(a))
      )

    console.log("🚀 ~ keysArray.length:", keysArray.length)


    keysArray.forEach(key => {
      const candleHistory = assetStore.get(key)
      const match = HighATR_Strategy(key, candleHistory)

      if (match) {
        const isBinance = BINANCE_INTERVALS.includes(getInterval(key))
        traderBoy().send(`match ${match.s} ${match.r} , ${key}`)

        if (isBinance) TradeAtBinance(key, match.s, match.r)
        else TradeAtBybit(key, match.s, match.r)
      }

    });




  } catch (error) {
    await traderBoy().send(`error at analyze kline ${error?.message}`)
  }
}

