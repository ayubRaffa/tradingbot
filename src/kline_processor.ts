import { getInterval, getKeySections, IntervalToMinutes } from './utils';
import { TradeAtBybit } from './trades/bybit/trading';
import { traderBoy } from './alerts/telegram';
import { assetStore } from 'candles_Process';
import { HighATR_Strategy } from 'strategies/highAtr';
import { TradeAtBinance } from 'trades/binance/trading';
import { strategyReturn } from 'types';
import { agg_Strategy } from 'strategies/aggregation';
import { TradeAtMexc } from 'trades/mexc/trading';
// import { MA_Strategy } from 'strategies/ma';


export async function AnalyzeKline(intervals: string[]) {
  console.log("🚀 ~ AnalyzeKline ~ intervals:", intervals)
  try {

    console.log("🚀 ~ AnalyzeKline ~ Array.from(assetStore.keys()):", Array.from(assetStore.keys()))
    const keysArray = Array.from(assetStore.keys())
      .filter((key) => {
        return intervals.includes(getInterval(key));
      }
      )
      .sort((a, b) =>
        IntervalToMinutes(getInterval(b)) - IntervalToMinutes(getInterval(a))
      )

    console.log("🚀 ~ keysArray.length:", keysArray)
    console.log("🚀 ~ keysArray.length:", keysArray.length)

    const pairsToTrade: (strategyReturn & { key: string })[] = []

    for (const key of keysArray) {
      const candleHistory = assetStore.get(key)

      const match = agg_Strategy(key, candleHistory)
        || HighATR_Strategy(key, candleHistory)


      if (match) {
        pairsToTrade.push({ ...match, key })
      }
    }



    if (pairsToTrade.length) {

      traderBoy().send(`match ${pairsToTrade.map((e) => JSON.stringify([e.r, e.s, e.p, e.key])).join(" ,  ")}`)
      for (const pair of pairsToTrade) {
        const { exchange } = getKeySections(pair.key);

        switch (exchange) {
          case "bn":
            await TradeAtBinance(pair.key, pair);
            break;

          case "by":
            await TradeAtBybit(pair.key, pair);
            break;

          case "mx":
            await TradeAtMexc(pair.key, pair);
            break;
        }
      }
    }







  } catch (error) {
    traderBoy().send(`error at analyze kline ${error?.message}`)
  }
}

