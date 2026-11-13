import { InstrumentsState, Strategies } from "types"
import { BACK_TEST_INTERVAL, entries } from "./main"
import { Matrix, inverse } from "ml-matrix";
import { aggregate, getSortDirection, IntervalToMinutes, sumGroups } from "utils";
import { calculateRSI, calculateSMA, calculateSMAList } from "indicators";
import { BOT_CONFIG } from "config";
import { getBinanceTaggedTokens } from "trades/binance/announcements";


export const tradeCount = {}

const blackList = ["BTCUSDT", "BTTCUSDT", "MOVEUSDT", "TUSDUSDT", "FUSDUSDT", "USDPUSDT", "ZECUSDT", "RLUSDUSDT", "USDDUSDT", "USDTBUSDT", "DAIUSDT", "USDCUSDT", "USDEUSDT", "BUSDT", "PYUSDT", "GUSDT", "FDUSDT", "TUSDT", "USTCUSDT"]
const whitelist: string[] = []
// ReadJsonFile("bestSymbols", "strategies").then((e: string[][]) => whitelist.push(...e.flat()))


export async function StrategiesV2(symbol: string, candleHistory: InstrumentsState[]): Promise<Strategies["name"][]> {
  if (blackList.includes(symbol)) return []
  // if (whitelist.includes(symbol)) return []



  const results = []

  const minutes = IntervalToMinutes(BACK_TEST_INTERVAL)

  const threshold =
    minutes <= 60
      ? .05
      : minutes <= 240
        ? .2
        : .25

  const [lastHistory, secondHistory, third] = candleHistory.slice(-4).reverse()




  try {



    if (!third.inds || !lastHistory.k.c || !lastHistory.inds.atr)
      return []


    // if (candleHistory.length < 500) return []

    const ks = candleHistory.map((e) => e.k)

    const { c, o } = lastHistory.k





    const multi = Math.max((1440 / 2) / minutes, 1)

    const { c: lowC, o: lowO, v: lowV } = aggregate(ks.slice(-3 * multi))
    const { c: medC, o: medO, l: medL, h: medH } = aggregate(ks.slice(-50 * multi, -3 * multi))
    // const { c: highC, o: highO } = aggregate(ks.slice(-100, -21))
    // const c = sumGroups(ks.slice(-120), 12)


    if (
      lowO > lowC &&
      medL > lowC &&
      !candleHistory
        .slice(-20 * multi, -3 * multi - 1)
        .find((e) => e.inds.atr * (3 + 2 * Math.log2(multi)) > (lowO - lowC))
    ) {
      return ["aaaa"]
    }


    if (
      lowO > lowC &&
      !candleHistory.slice(-20 * multi, -3 * multi - 1)
        .find((e) => e.inds?.atr * 2 * Math.log2(multi) > (lowO - lowC))
      &&
      medL > lowC
    ) {
      const sum = sumGroups(ks, Math.min(18, 2 * multi))
      const rsi = calculateRSI(sum.map((e) => e.c))
      if (rsi < 25) {
        return ["fffff"]
      }
    }

    // return []

    return results




  } catch (error) {

    // console.log("🚀 ~ StrategiesV2 ~ lastHistory:", lastHistory)

    console.error('Error handling movingAverageXStrategy:', error);
    return results

  }
}

// const baseAssetSymbols = ["BTCUSDT", "ETHUSDT", "SOLUSDT", "XRPUSDT"]
const options = [
  // {
  //   entryZ: 3,
  //   candleLength: 5,
  //   exitZD: .5,
  //   minNetProfitRate: (m: number) => .02 * Math.log(Math.max(m, 3)) / Math.log(3)
  // },
  // {
  //   entryZ: 3,
  //   candleLength: 10,
  //   exitZD: .5,
  //   minNetProfitRate: (m: number) => .02 * Math.log(Math.max(m, 3)) / Math.log(3)
  // },
  // {
  //   entryZ: 3,
  //   candleLength: 15,
  //   exitZD: .5,
  //   minNetProfitRate: (m: number) => .03 * Math.log(Math.max(m, 3)) / Math.log(3)
  // },
  // {
  //   entryZ: 3,
  //   candleLength: 25,
  //   exitZD: .5,
  //   minNetProfitRate: (m: number) => .03 * Math.log(Math.max(m, 3)) / Math.log(3)
  // },
  // {
  //   entryZ: 1.5,
  //   candleLength: 50,
  //   exitZD: .5,
  //   minNetProfitRate: (m: number) => .05 * Math.log(Math.max(m, 3)) / Math.log(3)
  // },
  // {
  //   entryZ: 3,
  //   candleLength: 600,
  //   exitZD: 1 / 2,
  //   minNetProfitRate: (m: number) => .02 * Math.log(Math.max(m, 3)) / Math.log(3)
  // },
  {
    entryZ: 3.5,
    candleLength: 300,
    exitZD: 1 / 2,
    minNetProfitRate: (m: number) => .05 * Math.log(Math.max(m, 3)) / Math.log(3)
  },
]

const ZScores: Record<string, { base: string, entryZ: number, ZScore: number, candleLength: number, exitZD: number }> = {}
// export const TPS: Record<string, number> = {}
export async function StrategiesV3(symbol: string, candleHistory: InstrumentsState[]): Promise<Strategies["name"][]> {

  if (
    blackList.includes(symbol)
    // || baseAssetSymbols.includes(symbol)
  ) return []

  const results = []
  try {


    if (candleHistory.slice(-25).filter((e) => (e.k.c - e.k.o) === 0).length > 2)
      return []

    const lastCandle = candleHistory[candleHistory.length - 1]

    for (let i = 0; i < options.length; i++) {
      const { candleLength, entryZ, exitZD, minNetProfitRate } = options[i];


      if (candleHistory.length <= candleLength) continue;




      // const tag_leader = await getBinanceTaggedTokens()
      const baseAssetSymbols =/*  tag_leader.find((p) => p.symbols.includes(symbol))?.leader ?? */["BTCUSDT"]

      if (baseAssetSymbols.includes(symbol)) return []

      //* base asset data 1
      const BaseAssetHistory1 = entries.slice(0).find((e) => e[0] === `${BACK_TEST_INTERVAL}.${baseAssetSymbols[0]}`)?.[1]
      if (!BaseAssetHistory1) {
        // console.count("BaseAsset not found")
        return []
      }
      const BaseAssetIndex1 = BaseAssetHistory1.findIndex((e) => Math.floor(e.k.t / 1_000) === Math.floor(lastCandle.k.t / 1_000))
      if (BaseAssetIndex1 === -1) {
        // console.count("timestamp not match")
        return []
      }
      const baseAssetSample1 = BaseAssetHistory1
        .slice(0, BaseAssetIndex1 + 1)
        .map((e) => e.k)

      if (baseAssetSample1.length <= candleLength) continue;


      const OldEntry = findMeanReversionEntry2(
        {
          symbol: baseAssetSymbols[0],
          candles: baseAssetSample1.slice(-candleLength, -1)
        },
        {
          symbol,
          candles: candleHistory.slice(-candleLength, -1).map((a) => a.k)
        },
        "USDT",
        {
          window: candleLength - 2,
          entryZ,
          exitZ: 1,
          feeRate: 0.002,
          slippageRate: 0.001,
          minNetProfitRate: .5,//minNetProfitRate(IntervalToMinutes(BACK_TEST_INTERVAL)),
          maxNetProfitRate: 10
        }
      );
      if (OldEntry.signal === "BUY_B") {
        continue
      }


      const { signal, zScore } = findMeanReversionEntry2(
        {
          symbol: baseAssetSymbols[0],
          candles: baseAssetSample1.slice(-candleLength)
        },
        {
          symbol,
          candles: candleHistory.slice(-candleLength).map((a) => a.k)
        },
        "USDT",
        {
          window: candleLength - 1,
          entryZ,
          exitZ: 1,
          feeRate: 0.002,
          slippageRate: 0.001,
          minNetProfitRate: .5,// minNetProfitRate(IntervalToMinutes(BACK_TEST_INTERVAL)),
          maxNetProfitRate: 10
        }
      );


      if (signal === "BUY_B") {

        const strategy = `${candleLength}_${entryZ}_${exitZD}`
        ZScores[`${symbol}.${lastCandle.k.t}.${strategy}`] = {
          entryZ,
          ZScore: Math.abs(zScore),
          candleLength,
          exitZD,
          base: baseAssetSymbols[0]
        }
        results.push(strategy)
        // }
      }



      // console.log("🚀 ~ StrategiesV2 ~ symbol:", symbol)

      //   const plan = calculateBuyBTpSl(
      //     {
      //       symbol: baseAssetSymbols[0],
      //       candles: baseAssetSample1.slice(-candleLength)
      //     },
      //     {
      //       symbol,
      //       candles: candleHistory.slice(-candleLength).map((a) => a.k)
      //     },
      //     {
      //       window: candleLength - 2,
      //       tpZDistance: exitZD,
      //       slZDistance: 1000,
      //       feeRate: 0.002,
      //       slippageRate: 0.0005,
      //     });

      //   if (plan) {
      //     TPS[`${symbol}.${lastCandle.k.t}.tp`] = plan.takeProfitPrice
      //     TPS[`${symbol}.${lastCandle.k.t}.sl`] = plan.stopLossPrice
      //   }



    }




    return results

  } catch (error) {
    console.error('Error handling sttayegy v3:', error?.message);
    process.exit()
    return results
  }
}

export function ExitStrategiesV3(symbol: string, lastCandle: InstrumentsState, entryCandleT: number, strategy: string, i: number): number | null {
  // if (!whitelist.includes(symbol)) return []

  const assetHistory = entries.find((e) => e[0] === `${BACK_TEST_INTERVAL}.${symbol}`)?.[1]

  const candleIndex = assetHistory?.findIndex((e) => e.k.t === lastCandle.k.t)
  const candleHistory = assetHistory.slice(0, candleIndex + 1)

  // const lastCandle = candleHistory[candleHistory.length - 1]

  const { ZScore, candleLength, entryZ, exitZD, base } = ZScores[`${symbol}.${entryCandleT}.${strategy}`]

  const baseHistory = entries.find((e) => e[0] === `${BACK_TEST_INTERVAL}.${base}`)?.[1]
  if (!baseHistory) {
    console.count("base not found ExitStrategiesV2")
    return null
  }
  const baseIndex = baseHistory
    ?.findIndex((e) => Math.floor(e.k.t / 10_000) === Math.floor(lastCandle.k.t / 10_000))

  if (!baseIndex) {
    console.count("timestamp not match ExitStrategiesV2")
    return null
  }
  const baseSample = baseHistory.slice(0, baseIndex).map((e) => e.k)



  try {



    if (candleHistory.length < candleLength) {
      return null
    }
    if (!ZScore) {
      console.error("ZScore not found")
      return null
    }

    const c = candleHistory.slice(0, -1)
      .map((e) => e.k)



    c[c.length - 1] = { ...lastCandle.k, c: lastCandle.k.c, }
    // baseSample[baseSample.length - 1] = { ...lastCandle.k, c: baseSample[baseSample.length - 1].l, }


    const entry = findMeanReversionEntry2(
      {
        symbol: base,
        candles: baseSample.slice(-candleLength)
      },
      {
        symbol,
        candles: c.slice(-candleLength)
      },
      "ASSET_B",
      {
        window: candleLength - 1,
        exitZ: Math.max(ZScore * exitZD, 1),
      }
    );
    if (entry.signal === "SELL_B") {
      return lastCandle.k.c
    }




  } catch (error) {

    // console.log("🚀 ~ StrategiesV2 ~ lastHistory:", lastHistory)

    console.error('Error handling exit strategy:', error.message);
    process.exit()
    return null

  }
}


type Candle = {
  c: number;
};


type SpotPosition = "USDT" | "ASSET_A" | "ASSET_B";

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
  assetA: { symbol: string; candles: Candle[] },
  assetB: { symbol: string; candles: Candle[] },
  position: SpotPosition = "USDT",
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
    console.log("🚀 ~ findMeanReversionEntry2 ~ b.length:", b.length)
    console.log("🚀 ~ findMeanReversionEntry2 ~ a.length:", a.length)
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

    const expectedLogMove = (zScore - exitZ) * std;
    if (!canCoverCosts(Math.abs(expectedLogMove))) {
      return result(
        "HOLD",
        null,
        "BUY_B rejected: expected reversion does not cover fees and minimum profit"
      );
    }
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
