import { getInterval, IntervalToMinutes } from './utils';
import { TradeAtBybit } from './trades/bybit/trading';
import { traderBoy } from './alerts/telegram';
import { assetStore } from 'candles_Process';
import { BINANCE_INTERVALS } from 'config';
import { HighATR_Strategy } from 'strategies/highAtr';
import { TradeAtBinance } from 'trades/binance/trading';
import { strategyReturn } from 'types';
import { agg_Strategy } from 'strategies/aggregation';
// import { MA_Strategy } from 'strategies/ma';


export async function AnalyzeKline(intervals: string[]) {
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

    const c: (strategyReturn & { key: string })[] = []

    for (const key of keysArray) {
      const candleHistory = assetStore.get(key)

      const match = agg_Strategy(key, candleHistory)
        || HighATR_Strategy(key, candleHistory)


      if (match) {
        c.push({ ...match, key })
      }
    }



    if (c.length) {

      traderBoy().send(`match ${c.map((e) => JSON.stringify([e.r, e.s, e.p, e.key])).join(" ,  ")}`)
      c.map(async (e) => {


        const isBinance = BINANCE_INTERVALS.includes(getInterval(e.key))

        if (isBinance) await TradeAtBinance(e.key, e)
        else
          await TradeAtBybit(e.key, e)
      })
    }







  } catch (error) {
    traderBoy().send(`error at analyze kline ${error?.message}`)
  }
}


