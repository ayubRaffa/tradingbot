import { getInterval, getKeySections, IntervalToMinutes, } from './utils';
import { traderBoy } from './alerts/telegram';
import { assetStore } from 'candles_Process';
import { strategyReturn } from 'types';
import { TradeValues } from 'trades/bybit/types';
import { MeanReversionEntryStrategy } from 'strategies/meanRevertion';
import { TradeAtBybit, TRADES_STATS as byTradeStats, /* ExitTrade as exitFromBy */ } from './trades/bybit/trading';
import { TradeAtMexc, TRADES_STATS as mxTradeStats, /* ExitTrade as exitFromMx */ } from 'trades/mexc/trading';
import { TradeAtBinance, TRADES_STATS as bnTradeStats, /* ExitTrade as exitFromBn */ } from 'trades/binance/trading';
import { bybitAnnouncement } from 'trades/bybit/announcements';
import { checkBinanceDelistingSymbol, getBinanceTaggedTokens } from 'trades/binance/announcements';

// import { MA_Strategy } from 'strategies/ma';

// import readline from "node:readline";


// const rl = readline.createInterface({
//   input: process.stdin,
//   output: process.stdout,
// });

// let terminateAnalytics = ""
// rl.on("line", (input) => {
//   const [command, value] = input.trim().split(" ");

//   if (command === "anal") {
//     speed = Number(value);
//     terminateAnalytics = value
//   }
// });


export async function AnalyzeKline(keys: string[]) {
  console.log("🚀 ~ keysArray.length:", keys.length)
  console.log("🚀 ~ AnalyzeKline ~ intervals:", [...new Set(keys.map((e) => e.split(/@|\./)[1]))])
  console.log("🚀 ~ AnalyzeKline ~ exchange:", [...new Set(keys.map((e) => e.split(/@|\./)[0]))])
  try {

    const keysArray = keys
      .sort((a, b) =>
        IntervalToMinutes(getInterval(b)) - IntervalToMinutes(getInterval(a))
      )
    // .sort((a, b) => {
    //   if (a.includes("BTCUSDT")) return -1;
    //   if (b.includes("BTCUSDT")) return 1;
    //   return 0;
    // })



    const pairsToTrade: (strategyReturn & { key: string })[] = []

    // const pairsToExit: string[] = []

    for (const key of keysArray) {
      const candleHistory = assetStore.get(key)
      // const reversion = isReversion(key)

      // if (reversion) {
      //   const exitMatch = MeanReversionExitStrategies(key, candleHistory)

      //   if (exitMatch)
      //     pairsToExit.push(key)
      // }

      const match = MeanReversionEntryStrategy(key, candleHistory)
      // || agg_Strategy(key, candleHistory)


      if (match)
        pairsToTrade.push({ ...match, key })

    }


    // if (pairsToExit.length)
    //   await exitTrade(pairsToExit)

    if (pairsToTrade.length)
      await filterAndTrade(pairsToTrade)










  } catch (error) {
    traderBoy(`error at analyze kline ${error?.message}`)
  }
}


async function filterAndTrade(pairsToTrade: (strategyReturn & {
  key: string;
})[]) {
  console.log(`
        match
        ${pairsToTrade.map((e) => `s:${e.Strategies} r:${e.ratio} p:${e.periods} ${e.key}`).join(" ,       ")}
        `)




  for (const pair of pairsToTrade) {
    const { exchange, symbol } = getKeySections(pair.key);



    if (exchange === "by") {

      // const { classification } = await bybitAnnouncement(pair.key);
      // if (classification !== "DELISTING_ANNOUNCED")
      await TradeAtBybit(pair.key, pair);

    }
    else if (exchange === "bn") {
      const willBeDelisted = await checkBinanceDelistingSymbol(pair.key)
      if (!willBeDelisted) {
        // const taggedCoins = await getBinanceTaggedTokens()
        // if (!taggedCoins.find((e) => e.symbols.includes(symbol)))
        await TradeAtBinance(pair.key, pair);
      }

    }
    else if (exchange === "mx") {

      await TradeAtMexc(pair.key, pair);

    }

  }
}

// async function exitTrade(keys: string[]) {
//   traderBoy(`
//         coin reverted => exit trade
//         ${keys.join(" ,       ")}
//         `)
//   for (const key of keys) {
//     const { exchange } = getKeySections(key);

//     switch (exchange) {
//       case "bn":
//         await exitFromBn(key, "mean reversion " + key);
//         break;

//       case "by":
//         await exitFromBy(key, "mean reversion " + key);
//         break;

//       case "mx":
//         await exitFromMx(key, "mean reversion " + key);
//         break;
//     }
//   }
// }


// function isReversion(key: string) {
//   const { exchange } = getKeySections(key)
//   let trade: TradeValues
//   switch (exchange) {
//     case "bn":
//       trade = bnTradeStats.get(key)
//       break;
//     case "by":
//       trade = byTradeStats.get(key)
//       break;
//     case "mx":
//       trade = mxTradeStats.get(key)
//       break;
//     default:
//       break;
//   }


//   if (trade)
//     return trade.strategyInfo.exitStrategy === "reversion"




// }

