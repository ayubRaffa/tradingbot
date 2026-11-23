import { traderBoy } from "alerts/telegram"
import { assetStore } from "candles_Process"
import { findMeanReversionEntry2 } from "indicators"
import { InstrumentsState, OHLC, strategyReturn } from "types"
import { createKey, getKeySections, IntervalToMinutes } from "utils"

// export const tradeCount = {}
// const whitelist: string[] = []
// ReadJsonFile("bestSymbols.mean", "strategies").then((e: string[][]) => whitelist.push(...e.flat()))


const blackList = ["BTCUSDT", "BTTCUSDT", "MOVEUSDT", "FUSDUSDT", "TUSDUSDT", "USDPUSDT", "ZECUSDT", "RLUSDUSDT", "USDDUSDT", "USDTBUSDT", "DAIUSDT", "USDCUSDT", "USDEUSDT", "BUSDT", "PYUSDT", "GUSDT", "FDUSDT", "TUSDT", "USTCUSDT"]


const params = [
  {
    entryZ: 2,
    candleLength: 600,
    exitZD: .5,
    minNetProfitRateFn: (m: number) => m === 1 ? .03 : m === 3 ? .05 : .5,
    p: 200
  },
]
export function MeanReversionEntryStrategy(key: string, candleHistory: InstrumentsState[]): strategyReturn {
  try {

    const { symbol, exchange, interval } = getKeySections(key)
    if (blackList.includes(symbol)) return null
    // console.log(whitelist.length, 'whitelist')
    // if (!whitelist.includes(symbol)) return null

    const minutes = IntervalToMinutes(interval)

    if (candleHistory.slice(-20).filter((e) => e.k.c - e.k.o === 0).length > 2)
      return null

    const btcHistory = assetStore.get(createKey("BTCUSDT", exchange, interval)) //entries.find((e) => e[0] === `${BOT_CONFIG.BACK_TEST_INTERVAL}.BTCUSDT`)?.[1]
    if (!btcHistory) {
      console.count("btc not found")
      return null
    }



    const lastCandle = candleHistory[candleHistory.length - 1]


    if (Math.floor(btcHistory[btcHistory.length - 1].k.t / 10_000) !== Math.floor(lastCandle.k.t / 10_000)) {
      console.log(key)
      console.log("🚀 ~ MeanReversionEntryStrategy ~ btcHistory[btcHistory.length - 1].k.t:", btcHistory[btcHistory.length - 1].k.t)
      console.log("🚀 ~ MeanReversionEntryStrategy ~ lastCandle.k.t:", lastCandle.k.t)
      console.count("timestamp not match")
      return null
    }




    for (let i = 0; i < params.length; i++) {
      const { candleLength, entryZ, exitZD, minNetProfitRateFn, p } = params[i];




      const assetACandles = btcHistory.slice(-candleLength).map((e) => e.k)
      const assetBCandles = candleHistory.slice(-candleLength).map((a) => a.k)

      // for (let j = 1; j <= 5; j++) {
      //   const OldEntry = findMeanReversionEntry2(
      //     {
      //       symbol: "BTCUSDT",
      //       candles: assetACandles.slice(-candleLength, -j)
      //     },
      //     {
      //       symbol,
      //       candles: assetBCandles.slice(-candleLength, -j)
      //     },
      //     "USDT",
      //     {
      //       window: candleLength - 1 - j,
      //       entryZ,
      //       exitZ: 1,
      //       feeRate: 0.002,
      //       slippageRate: 0.001,
      //       minNetProfitRate: minNetProfitRate(minutes),
      //       maxNetProfitRate: 1
      //     }

      //   );
      //   if (OldEntry.signal !== "BUY_B") {
      //     return null
      //   }

      // }

      const entry = findMeanReversionEntry2(
        {
          symbol: "BTCUSDT",
          candles: assetACandles
        },
        {
          symbol,
          candles: assetBCandles
        },
        "USDT",
        {
          window: candleLength - 1,
          entryZ,
          exitZ: 1,
          minNetProfitRate: minNetProfitRateFn(minutes),
        }
      );
      if (entry.signal === "BUY_B") {
        return {
          Strategies: `${entryZ}_${candleLength}_${exitZD}`,
          meanOptions: {
            candleLength,
            exitZD,
            ZScore: entry.zScore,
            assets: { A: assetACandles, B: assetBCandles }
          },
          ratio: "0,0,entry",
          periods: p,
          candle: lastCandle,
          exitStrategy: "reversion",
        }
      }

    }


    return null

  } catch (error) {

    console.error('Error handling movingAverageXStrategy:', error);
    return null

  }
}






