import { getInterval, getKeySections, IntervalToMinutes } from './utils';
import { traderBoy } from './alerts/telegram';
import { assetStore } from 'candles_Process';
import { HighATR_Strategy } from 'strategies/highAtr';
import { strategyReturn } from 'types';
import { agg_Strategy } from 'strategies/aggregation';
import { TradeValues } from 'trades/bybit/types';
import { MeanReversionEntryStrategy, MeanReversionExitStrategies } from 'strategies/meanRevertion';
import { TradeAtBybit, TRADES_STATS as byTradeStats, ExitTrade as exitFromBy } from './trades/bybit/trading';
import { TradeAtMexc, TRADES_STATS as mxTradeStats, ExitTrade as exitFromMx } from 'trades/mexc/trading';
import { TradeAtBinance, TRADES_STATS as bnTradeStats, ExitTrade as exitFromBn } from 'trades/binance/trading';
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
      .sort((a, b) => {
        if (a.includes("BTCUSDT")) return -1;
        if (b.includes("BTCUSDT")) return 1;
        return 0;
      })

    console.log("🚀 ~ keysArray.length:", keysArray.length)
    console.log("🚀 ~ keysArray[0]", keysArray[0])

    const pairsToTrade: (strategyReturn & { key: string })[] = []
    const pairsToExit: string[] = []

    for (const key of keysArray) {
      const candleHistory = assetStore.get(key)
      const reversion = isReversion(key)

      if (reversion) {
        const exitMatch = MeanReversionExitStrategies(key, candleHistory)

        if (exitMatch)
          pairsToExit.push(key)
      }

      const match = MeanReversionEntryStrategy(key, candleHistory)
        || agg_Strategy(key, candleHistory)


      if (match)
        pairsToTrade.push({ ...match, key })

    }


    if (pairsToExit.length)
      await exitTrade(pairsToExit)

    if (pairsToTrade.length)
      await enterTrade(pairsToTrade)










  } catch (error) {
    traderBoy(`error at analyze kline ${error?.message}`)
  }
}


async function enterTrade(pairsToTrade: (strategyReturn & {
  key: string;
})[]) {
  traderBoy(`
        match
        ${pairsToTrade.map((e) => `s:${e.Strategies} r:${e.ration} p:${e.periods} ${e.key}`).join(" ,       ")}
        `)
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

async function exitTrade(keys: string[]) {
  traderBoy(`
        coin reverted => exit trade
        ${keys.join(" ,       ")}
        `)
  for (const key of keys) {
    const { exchange } = getKeySections(key);

    switch (exchange) {
      case "bn":
        await exitFromBn(key, "mean reversion " + key);
        break;

      case "by":
        await exitFromBy(key, "mean reversion " + key);
        break;

      case "mx":
        await exitFromMx(key, "mean reversion " + key);
        break;
    }
  }
}


function isReversion(key: string) {
  const { exchange } = getKeySections(key)
  let trade: TradeValues
  switch (exchange) {
    case "bn":
      trade = bnTradeStats.get(key)
      break;
    case "by":
      trade = byTradeStats.get(key)
      break;
    case "mx":
      trade = mxTradeStats.get(key)
      break;
    default:
      break;
  }


  if (trade)
    return trade.strategyInfo.exitStrategy === "reversion"




}

