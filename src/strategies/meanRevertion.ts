import { assetStore } from "candles_Process"
import { InstrumentsState, OHLC, strategyReturn } from "types"
import { createKey, getKeySections, IntervalToMinutes } from "utils"

// export const tradeCount = {}
// const whitelist: string[] = []
// ReadJsonFile("bestSymbols.mean", "strategies").then((e: string[][]) => whitelist.push(...e.flat()))


const blackList = ["BTCUSDT", "BTTCUSDT", "MOVEUSDT", "FUSDUSDT", "TUSDUSDT", "USDPUSDT", "ZECUSDT", "RLUSDUSDT", "USDDUSDT", "USDTBUSDT", "DAIUSDT", "USDCUSDT", "USDEUSDT", "BUSDT", "PYUSDT", "GUSDT", "FDUSDT", "TUSDT", "USTCUSDT"]

const options = [
  {
    entryZ: 1.4,
    candleLength: 5,
    exitZD: 1,
    minNetProfitRate: (m: number) => .03 * Math.log(Math.max(m, 3)) / Math.log(3)
  },
  {
    entryZ: 1.6,
    candleLength: 10,
    exitZD: 1,
    minNetProfitRate: (m: number) => .03 * Math.log(Math.max(m, 3)) / Math.log(3)
  },
  {
    entryZ: 1.8,
    candleLength: 15,
    exitZD: 1,
    minNetProfitRate: (m: number) => .04 * Math.log(Math.max(m, 3)) / Math.log(3)
  },
  {
    entryZ: 2,
    candleLength: 25,
    exitZD: 1,
    minNetProfitRate: (m: number) => .04 * Math.log(Math.max(m, 3)) / Math.log(3)
  },
  {
    entryZ: 2.2,
    candleLength: 50,
    exitZD: 1,
    minNetProfitRate: (m: number) => .04 * Math.log(Math.max(m, 3)) / Math.log(3)
  },
  {
    entryZ: 2.4,
    candleLength: 100,
    exitZD: 1,
    minNetProfitRate: (m: number) => .04 * Math.log(Math.max(m, 3)) / Math.log(3)
  },
  {
    entryZ: 2.6,
    candleLength: 300,
    exitZD: 1,
    minNetProfitRate: (m: number) => .04 * Math.log(Math.max(m, 3)) / Math.log(3)
  },
  {
    entryZ: 2.8,
    candleLength: 600,
    exitZD: 1,
    minNetProfitRate: (m: number) => .04 * Math.log(Math.max(m, 3)) / Math.log(3)
  },
  {
    entryZ: 3,
    candleLength: 999,
    exitZD: 1,
    minNetProfitRate: (m: number) => .04 * Math.log(Math.max(m, 3)) / Math.log(3)
  },
]
// const options = [
//   {
//     entryZ: 1.5,
//     candleLength: 5,
//     exitZD: .75,
//     minNetProfitRate: (m: number) => .02 * Math.log(Math.max(m, 3)) / Math.log(3)
//   },
//   {
//     entryZ: 2,
//     candleLength: 10,
//     exitZD: .75,
//     minNetProfitRate: (m: number) => .02 * Math.log(Math.max(m, 3)) / Math.log(3)
//   },
//   {
//     entryZ: 2.2,
//     candleLength: 15,
//     exitZD: .75,
//     minNetProfitRate: (m: number) => .02 * Math.log(Math.max(m, 3)) / Math.log(3)
//   },
//   {
//     entryZ: 2.5,
//     candleLength: 25,
//     exitZD: .75,
//     minNetProfitRate: (m: number) => .02 * Math.log(Math.max(m, 3)) / Math.log(3)
//   },
//   {
//     entryZ: 2.7,
//     candleLength: 50,
//     exitZD: .75,
//     minNetProfitRate: (m: number) => .02 * Math.log(Math.max(m, 3)) / Math.log(3)
//   },
// ]
export function MeanReversionEntryStrategy(key: string, candleHistory: InstrumentsState[]): strategyReturn {
  try {

    const { symbol, exchange, interval } = getKeySections(key)
    if (blackList.includes(symbol)) return null
    // console.log(whitelist.length, 'whitelist')
    // if (!whitelist.includes(symbol)) return null

    const minutes = IntervalToMinutes(interval)


    // const candleLength = minutes <= 5 ? 300 : minutes <= 15 ? 100 : 50
    for (let i = 0; i < options.length; i++) {
      const { candleLength, entryZ, exitZD, minNetProfitRate } = options[i];


      if (candleHistory.slice(-10).filter((e) => e.k.c - e.k.o === 0).length > 2)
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


      const entry = findMeanReversionEntry2(
        {
          symbol: "BTCUSDT",
          candles: btcHistory.slice(-candleLength).map((e) => e.k)
        },
        {
          symbol,
          candles: candleHistory.slice(-candleLength).map((a) => a.k)
        },
        "USDT",
        {
          window: candleLength - 1,
          entryZ,
          feeRate: 0.002,
          slippageRate: 0.001,
          minNetProfitRate: minNetProfitRate(minutes),
          maxNetProfitRate: 100
        }
      );
      if (entry.signal === "BUY_B") {
        // console.log("Entry opportunity:", entry.asset);
        // ZScores[`${key}.${lastCandle.k.t}`] = entry.zScore
        // console.log("Z-score:", entry.zScore);
        return {
          Strategies: "MR_Entry_" + candleLength,
          meanOptions: {
            candleLength,
            entryZ,
            exitZD,
            ZScore: entry.zScore
          },
          ratio: "0,0,entry",
          periods: 100,
          candle: lastCandle,
          exitStrategy: "reversion",
        }
      }

    }


    /*  const result = filterCoinsFollowingBTC(
       { symbol: "BTCUSDT", candles: btcHistory.slice(-25, -5).map((e) => e.k) },
       [
         { symbol, candles: candleHistory.slice(-25, -5).map((a) => a.k) }
       ],
       {
         minCorrelation: 0.7,
         maxSpreadAutocorrelation: 0.99,
         maxHalfLifeCandles: 100,
         // minCandles: 22,
       }
     );
     if (result.accepted.length) {
       const entry2 = findMeanReversionEntry2(
         { symbol: "BTCUSDT", candles: btcHistory.slice(-candleLength).map((a) => a.k) },
         { symbol, candles: candleHistory.slice(-candleLength).map((a) => a.k) },
         "USDT",
         {
           window: candleLength - 5,
           entryZ: entryZ - 1,
           exitZ: exitZ - 1,
         }
       );
       if (entry2.signal === "BUY_B") {
         // console.log(symbol);
         // console.log("Entry opportunity:", entry.asset);
         // console.log("Z-score:", entry.zScore);
         ZScores[key] = entry2.zScore
         return {
           Strategies: "MeanReversionEntry2222",
           ratio: "0,0,",
           periods: 15,
           candle: lastCandle,
           exitStrategy: "sl/tp",
         }
       }
     }

     const result2 = filterCoinsFollowingBTC(
       { symbol: "BTCUSDT", candles: btcHistory.slice(-20, -2).map((e) => e.k) },
       [
         { symbol, candles: candleHistory.slice(-20, -2).map((a) => a.k) }
       ],
       {
         minCorrelation: 0.95,
         maxSpreadAutocorrelation: 0.95,
         maxHalfLifeCandles: 100,
         // useCointegration: true,

         // minCandles: 22,
       }
     );
     if (result2.accepted.length) {
       const entry3 = findMeanReversionEntry2(
         { symbol: "BTCUSDT", candles: btcHistory.slice(-candleLength).map((e) => e.k) },
         { symbol, candles: candleHistory.slice(-candleLength).map((a) => a.k) },
         "USDT",
         {
           window: candleLength - 5,
           entryZ: entryZ - 2,
         }
       );
       if (entry3.signal === "BUY_B") {
         ZScores[key] = entry3.zScore
         // console.log("🚀 ~ StrategiesV2 ~ entry2:", entry2)
         // console.log(symbol);
         return {
           Strategies: "MeanReversionEntry3333",
           ratio: "0,0,",
           periods: 15,
           candle: lastCandle,
           exitStrategy: "sl/tp",
         }
       }
     } */

    return null

  } catch (error) {

    // console.log("🚀 ~ StrategiesV2 ~ lastHistory:", lastHistory)

    console.error('Error handling movingAverageXStrategy:', error);
    return null

  }
}

export function MeanReversionExitStrategies(
  key: string,
  assetLastPrice: number,
  btcLastPrice: number,
  meanOptions: strategyReturn["meanOptions"]
): boolean {


  const { symbol, exchange, interval } = getKeySections(key)

  const btcHistory = assetStore.get(createKey("BTCUSDT", exchange, interval))
  const candleHistory = assetStore.get(key)

  if (!btcHistory) {
    console.count("btc not found")
    return null
  }

  // const lastCandle = candleHistory[candleHistory.length - 1]

  // if (Math.floor(btcHistory[btcHistory.length - 1].k.t / 10_000) !== Math.floor(lastCandle.k.t / 10_000)) {
  //   console.count("timestamp not match")
  //   return null
  // }





  try {


    if (!meanOptions) {
      console.error("meanOptions not found")
      return null
    }

    const { ZScore, candleLength, entryZ, exitZD } = meanOptions


    const AssetSample = candleHistory
      .slice(-candleLength)
      .map((a) => a.k)

    AssetSample[AssetSample.length - 1] = { c: assetLastPrice, t: 0, h: 0, v: 0, l: 0, o: 0 }
    const entry2 = findMeanReversionEntry2(
      {
        symbol: "BTCUSDT",
        candles: btcHistory
          .slice(-candleLength)
          .map((e) => e.k)
      },
      {
        symbol,
        candles: AssetSample
      },
      "ASSET_B",
      {
        window: candleLength - 1,
        exitZ: ZScore - exitZD,
      }
    );
    if (entry2.signal === "SELL_B") {
      // zScore[key] = undefined
      return true
    }





  } catch (error) {

    // console.log("🚀 ~ StrategiesV2 ~ lastHistory:", lastHistory)

    console.error('Error handling movingAverageXStrategy:', error);
    return false

  }
}



type SpotSignal = "BUY_A" | "BUY_B" | "SELL_A" | "SELL_B" | "HOLD";

type EntryOptions2 = {
  window?: number;
  entryZ?: number;
  exitZ?: number;
  hedgeRatio?: number;

  feeRate?: number;       // Per-side fee, e.g. 0.001 = 0.1%
  slippageRate?: number;  // Estimated per-side slippage
  minNetProfitRate?: number; // Required net profit after costs
  maxNetProfitRate?: number
};

type EntrySignal2 = {
  asset: string | null;
  zScore: number | null;
  ratio: number | null;
  signal: SpotSignal;
  reason: string;
};

function findMeanReversionEntry2(
  assetA: { symbol: string; candles: OHLC[] },
  assetB: { symbol: string; candles: OHLC[] },
  position: "USDT" | "ASSET_A" | "ASSET_B" = "USDT",
  options: EntryOptions2 = {}
): EntrySignal2 {
  const {
    window = 30,
    entryZ = 50,
    exitZ = 0.5,
    hedgeRatio = 1,

    feeRate = 0.002,
    slippageRate = 0.0005,
    minNetProfitRate = 0.004,
    maxNetProfitRate = 1
  } = options;

  if (!Number.isInteger(window) || window < 2) {
    throw new Error("window must be an integer >= 2");
  }

  if (
    !Number.isFinite(entryZ) ||
    !Number.isFinite(exitZ) ||
    entryZ <= 0 ||
    exitZ < 0 ||
    exitZ >= entryZ
  ) {
    console.log("🚀 ~ findMeanReversionEntry2 ~ exitZ:", exitZ)
    console.log("🚀 ~ findMeanReversionEntry2 ~ entryZ:", entryZ)
    throw new Error("Require entryZ > exitZ >= 0");
  }

  if (!Number.isFinite(hedgeRatio)) {
    throw new Error("hedgeRatio must be finite");
  }

  if (assetA.symbol === assetB.symbol) {
    throw new Error("Assets must be different");
  }

  const a = assetA.candles;
  const b = assetB.candles;

  if (a.length !== b.length) {
    console.log("🚀 ~ findMeanReversionEntry2 ~ a.length:", a.length)
    console.log("🚀 ~ findMeanReversionEntry2 ~ b.length:", b.length)
    throw new Error("Candle arrays must have equal lengths");
  }

  const n = a.length;

  const hold = (reason: string): EntrySignal2 => ({
    asset: null,
    zScore: null,
    ratio: null,
    signal: "HOLD",
    reason,
  });

  if (n < window + 1) {
    return hold("Insufficient candle history");
  }

  const spreads: number[] = [];

  for (let i = 0; i < n; i++) {
    const pa = a[i].c;
    const pb = b[i].c;

    if (
      !Number.isFinite(pa) ||
      !Number.isFinite(pb) ||
      pa <= 0 ||
      pb <= 0
    ) {
      console.log("🚀 ~ findMeanReversionEntry2 ~ pb:", pb)
      console.log("🚀 ~ findMeanReversionEntry2 ~ pa:", pa)
      throw new Error(`Invalid close price at index ${i}`);
    }

    spreads.push(
      Math.log(pa) - hedgeRatio * Math.log(pb)
    );
  }

  // Use the previous window candles, excluding the latest.
  const history = spreads.slice(n - window - 1, n - 1);

  const mean =
    history.reduce((sum, value) => sum + value, 0) /
    window;

  const variance =
    history.reduce(
      (sum, value) => sum + (value - mean) ** 2,
      0
    ) / (window - 1);

  const std = Math.sqrt(variance);
  const spread = spreads[n - 1];
  const ratio = a[n - 1].c / b[n - 1].c;

  if (!Number.isFinite(std) || std < 1e-12) {
    return hold("Spread volatility is too low");
  }

  const zScore = (spread - mean) / std;

  const result = (
    signal: SpotSignal,
    asset: string | null,
    reason: string
  ): EntrySignal2 => ({
    asset,
    zScore,
    ratio,
    signal,
    reason,
  });
  const canCoverCosts = (expectedLogMove: number): boolean => {
    if (
      !Number.isFinite(expectedLogMove) ||
      expectedLogMove <= 0
    ) {
      return false;
    }

    // Estimated gross return implied by spread reversion.
    const grossReturn = Math.expm1(expectedLogMove);

    // Approximate round-trip costs.
    const roundTripCost =
      2 * feeRate + 2 * slippageRate;

    const netReturn = grossReturn - roundTripCost;

    return netReturn >= minNetProfitRate && netReturn < maxNetProfitRate;
  };
  // Exit rules come before entry rules.
  if (position === "ASSET_A" && zScore >= -exitZ) {
    return result(
      "SELL_A",
      assetA.symbol,
      "Spread reverted; sell A into USDT"
    );
  }

  if (position === "ASSET_B" && zScore <= exitZ) {
    return result(
      "SELL_B",
      assetB.symbol,
      "Spread reverted; sell B into USDT"
    );
  }

  // Enter only when holding USDT.
  if (position === "USDT" && zScore <= -entryZ) {
    return result(
      "BUY_A",
      assetA.symbol,
      "A is relatively cheap; buy A with USDT"
    );
  }

  if (position === "USDT" && zScore >= entryZ && zScore < 10) {
    const expectedLogMove = (zScore - exitZ) * std;

    if (!canCoverCosts(expectedLogMove)) {
      return result(
        "HOLD",
        null,
        "BUY_B rejected: expected reversion does not cover fees and minimum profit"
      );
    }
    return result(
      "BUY_B",
      assetB.symbol,
      "B is relatively cheap; buy B with USDT"
    );
  }

  return result(
    "HOLD",
    null,
    "No entry or exit condition met"
  );
}


