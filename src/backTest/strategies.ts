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
  {
    entryZ: 1.4,
    candleLength: 5,
    exitZD: 1.3,
    minNetProfitRate: (m: number) => .03 * Math.log(Math.max(m, 3)) / Math.log(3)
  },
  {
    entryZ: 1.6,
    candleLength: 10,
    exitZD: 1.3,
    minNetProfitRate: (m: number) => .03 * Math.log(Math.max(m, 3)) / Math.log(3)
  },
  {
    entryZ: 1.8,
    candleLength: 15,
    exitZD: 1.5,
    minNetProfitRate: (m: number) => .04 * Math.log(Math.max(m, 3)) / Math.log(3)
  },
  {
    entryZ: 2,
    candleLength: 25,
    exitZD: 1,
    minNetProfitRate: (m: number) => .04 * Math.log(Math.max(m, 3)) / Math.log(3)
  },
  {
    entryZ: 2.5,
    candleLength: 50,
    exitZD: 1,
    minNetProfitRate: (m: number) => .04 * Math.log(Math.max(m, 3)) / Math.log(3)
  },
  {
    entryZ: 2.7,
    candleLength: 100,
    exitZD: 1,
    minNetProfitRate: (m: number) => .04 * Math.log(Math.max(m, 3)) / Math.log(3)
  },
  {
    entryZ: 3,
    candleLength: 300,
    exitZD: .75,
    minNetProfitRate: (m: number) => .04 * Math.log(Math.max(m, 3)) / Math.log(3)
  },
  {
    entryZ: 3.5,
    candleLength: 600,
    exitZD: .75,
    minNetProfitRate: (m: number) => .04 * Math.log(Math.max(m, 3)) / Math.log(3)
  },
  {
    entryZ: 4,
    candleLength: 999,
    exitZD: .75,
    minNetProfitRate: (m: number) => .04 * Math.log(Math.max(m, 3)) / Math.log(3)
  },
]

const ZScores: Record<string, { base: string, entryZ: number, ZScore: number, candleLength: number, exitZD: number }> = {}
export const TPS: Record<string, number> = {}
export async function StrategiesV3(symbol: string, candleHistory: InstrumentsState[]): Promise<Strategies["name"][]> {

  if (
    blackList.includes(symbol)
    // || baseAssetSymbols.includes(symbol)
  ) return []

  const results = []
  try {


    for (let i = 0; i < options.length; i++) {
      const { candleLength, entryZ, exitZD, minNetProfitRate } = options[i];


      if (candleHistory.length <= candleLength) return []

      if (candleHistory.slice(-10).filter((e) => (e.k.c - e.k.o) === 0).length > 2)
        return []
      const lastCandle = candleHistory[candleHistory.length - 1]

      // const tag_leader = await getBinanceTaggedTokens()
      const baseAssetSymbols =/*  tag_leader.find((p) => p.symbols.includes(symbol))?.leader ?? */["BTCUSDT"]
      if (!baseAssetSymbols) {
        // console.count("symbol not found in tags")
        return []
      }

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

      if (baseAssetSample1.length <= candleLength) return []



      // if (baseAssetSymbols[0] !== "BTCUSDT") {

      //   //* base asset data 2
      //   const btcHistory1 = entries.slice(0).find((e) => e[0] === `${BACK_TEST_INTERVAL}.BTCUSDT`)?.[1]
      //   if (!btcHistory1) {
      //     // console.count("btc not found")
      //     return []
      //   }
      //   const btcIndex1 = btcHistory1.findIndex((e) => Math.floor(e.k.t / 1_000) === Math.floor(lastCandle.k.t / 1_000))
      //   if (btcIndex1 === -1) {
      //     // console.count("timestamp not match")
      //     return []
      //   }
      //   const btcSample1 = btcHistory1
      //     .slice(0, btcIndex1 + 1)
      //     .map((e) => e.k)

      //   if (btcSample1.length <= candleLength) return []

      //   const { signal, zScore } = findMeanReversionEntry2(
      //     {
      //       symbol: "BTCUSDT",
      //       candles: btcSample1.slice(-candleLength)
      //     },
      //     {
      //       symbol,
      //       candles: candleHistory.slice(-candleLength).map((a) => a.k)
      //     },
      //     "USDT",
      //     {
      //       window: candleLength - 2,
      //       entryZ,
      //       exitZ: 1,
      //       feeRate: 0.002,
      //       slippageRate: 0.001,
      //       minNetProfitRate: minNetProfitRate(IntervalToMinutes(BACK_TEST_INTERVAL)),
      //       maxNetProfitRate: 1
      //     }
      //   );


      //   if (signal !== "BUY_B") return []

      // }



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
          minNetProfitRate: minNetProfitRate(IntervalToMinutes(BACK_TEST_INTERVAL)),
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

export function ExitStrategiesV3(symbol: string, t: number, entryCandleT: number, strategy: string, i: number): "forget" | "sell" {
  // if (!whitelist.includes(symbol)) return []

  const assetHistory = entries.find((e) => e[0] === `${BACK_TEST_INTERVAL}.${symbol}`)?.[1]

  const candleIndex = assetHistory?.findIndex((e) => e.k.t === t)
  const candleHistory = assetHistory.slice(0, candleIndex + 1)

  const lastCandle = candleHistory[candleHistory.length - 1]

  const { ZScore, candleLength, entryZ, exitZD, base } = ZScores[`${symbol}.${entryCandleT}.${strategy}`]

  const baseHistory = entries.find((e) => e[0] === `${BACK_TEST_INTERVAL}.${base}`)?.[1]
  if (!baseHistory) {
    console.count("base not found ExitStrategiesV2")
    return "forget"
  }
  const baseIndex = baseHistory?.findIndex((e) => Math.floor(e.k.t / 10_000) === Math.floor(lastCandle.k.t / 10_000))

  if (!baseIndex) {
    console.count("timestamp not match ExitStrategiesV2")
    return "forget"
  }
  const baseSample = baseHistory.slice(0, baseIndex).map((e) => e.k)



  try {



    if (candleHistory.length < candleLength) {
      return "forget"
    }
    if (!ZScore) {
      console.error("ZScore not found")
      return "forget"
    }

    const c = candleHistory.slice(0, -1)
      .map((e) => e.k)


    c[c.length - 1] = { ...lastCandle.k, c: lastCandle.k.h, }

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
        exitZ: ZScore - exitZD,
      }
    );


    if (entry.signal === "SELL_B") {
      return "sell"
    }



  } catch (error) {

    // console.log("🚀 ~ StrategiesV2 ~ lastHistory:", lastHistory)

    console.error('Error handling exit strategy:', error.message);
    process.exit()
    return "forget"

  }
}


type Candle = {
  c: number;
};

type CoinInput = {
  symbol: string;
  candles: Candle[];
};

type CoinFilterOptions = {
  minCorrelation?: number;
  maxSpreadAutocorrelation?: number;
  maxHalfLifeCandles?: number;
  minCandles?: number;
  useCointegration?: boolean;
  CointegrationValue?: number;
};

type CoinFilterResult = {
  symbol: string;
  accepted: boolean;
  correlation: number;
  spreadAutocorrelation: number;
  halfLifeCandles: number;
  reason: string;

  // New fields
  hedgeRatio?: number;
  cointegrationStatistic?: number;
};

function filterCoinsFollowingBTC(
  btc: CoinInput,
  coins: CoinInput[],
  options: CoinFilterOptions = {}
): {
  accepted: CoinFilterResult[];
  rejected: CoinFilterResult[];
} {
  const {
    minCorrelation = 0.5,
    maxSpreadAutocorrelation = 0.95,
    maxHalfLifeCandles = 50,
    minCandles = 10,
    useCointegration = false,
  } = options;

  if (
    !Number.isFinite(minCorrelation) ||
    minCorrelation < -1 ||
    minCorrelation > 1
  ) {
    throw new Error("minCorrelation must be between -1 and 1");
  }

  if (
    !Number.isFinite(maxSpreadAutocorrelation) ||
    maxSpreadAutocorrelation < 0 ||
    maxSpreadAutocorrelation > 1
  ) {
    throw new Error(
      "maxSpreadAutocorrelation must be between 0 and 1"
    );
  }

  if (
    !Number.isInteger(maxHalfLifeCandles) ||
    maxHalfLifeCandles < 1 ||
    !Number.isInteger(minCandles) ||
    minCandles < 10
  ) {
    throw new Error("Invalid candle-count options");
  }


  const accepted: CoinFilterResult[] = [];
  const rejected: CoinFilterResult[] = [];

  function reject(
    symbol: string,
    reason: string
  ): CoinFilterResult {
    return {
      symbol,
      accepted: false,
      correlation: NaN,
      spreadAutocorrelation: NaN,
      halfLifeCandles: NaN,
      reason,
    };
  }

  function mean(values: number[]): number {
    return values.reduce((s, x) => s + x, 0) / values.length;
  }

  function correlation(
    x: number[],
    y: number[]
  ): number {
    const mx = mean(x);
    const my = mean(y);

    let covariance = 0;
    let vx = 0;
    let vy = 0;

    for (let i = 0; i < x.length; i++) {
      const dx = x[i] - mx;
      const dy = y[i] - my;

      covariance += dx * dy;
      vx += dx * dx;
      vy += dy * dy;
    }

    if (vx === 0 || vy === 0) return NaN;

    return covariance / Math.sqrt(vx * vy);
  }

  function validateCandles(
    candles: Candle[]
  ): boolean {
    return (
      candles.length >= minCandles &&
      candles.every(
        (c) => Number.isFinite(c.c) && c.c > 0
      )
    );
  }

  if (!validateCandles(btc.candles)) {
    console.log("🚀 ~ filterCoinsFollowingBTC ~ btc.candles:", btc.candles.length)
    throw new Error("BTC has insufficient or invalid candles");
  }

  const btcCloses = btc.candles.map((c) => c.c);
  const btcReturns = btcCloses
    .slice(1)
    .map((price, i) =>
      Math.log(price / btcCloses[i])
    );

  for (const coin of coins) {
    if (coin.symbol === btc.symbol) continue;

    if (coin.candles.length !== btc.candles.length) {
      rejected.push(
        reject(coin.symbol, "Candle arrays have different lengths")
      );
      continue;
    }

    if (!validateCandles(coin.candles)) {
      rejected.push(
        reject(coin.symbol, "Insufficient or invalid candles")
      );
      continue;
    }

    const closes = coin.candles.map((k) => k.c);
    const returns = closes
      .slice(1)
      .map((price, i) =>
        Math.log(price / closes[i])
      );
    //!

    const corr = correlation(
      returns,
      btcReturns
    );
    //!

    if (!Number.isFinite(corr)) {
      rejected.push(
        reject(coin.symbol, "Correlation cannot be calculated")
      );
      continue;
    }

    if (corr < minCorrelation) {
      rejected.push({
        ...reject(coin.symbol, "Moves insufficiently with BTC"),
        correlation: corr,
      });
      continue;
    }
    let spread: number[]
    let eg: CointegrationResult

    if (useCointegration) {


      eg = testCointegration(
        btcCloses,
        closes,
        1 // ADF lag count; tune and validate later
      );
      /* if (eg.pValue > maxCointegrationPValue) {
        rejected.push({
          ...reject(
            coin.symbol,
            "Cointegration p-value too high"
          ),
          correlation: corr,
          cointegrationStatistic: eg.statistic,
        }); */

      if (!eg.passesApproximateFivePercent) {
        rejected.push({
          ...reject(
            coin.symbol,
            "Failed cointegration screening"
          ),
          correlation: corr,
          cointegrationStatistic: eg.statistic,
        });

        continue;
      }
      spread = eg.residuals;

    }

    // Test the coin/BTC log-price ratio for persistence.
    // This is a screening heuristic, not a cointegration test.
    spread ||= closes.map(
      (price, i) =>
        Math.log(price) - Math.log(btcCloses[i])
    );


    // Use the estimated coin/BTC relationship.
    // Residuals already include the estimated intercept.


    const spreadMean = mean(spread);
    const centered = spread.map((x) => x - spreadMean);

    const previous = centered.slice(0, -1);
    const current = centered.slice(1);

    const phi = correlation(previous, current);

    // Use a regression-style AR(1) coefficient for the spread.
    let numerator = 0;
    let denominator = 0;

    for (let i = 1; i < centered.length; i++) {
      numerator += centered[i - 1] * centered[i];
      denominator += centered[i - 1] ** 2;
    }

    const spreadAuto =
      denominator > 0 ? numerator / denominator : NaN;

    if (
      !Number.isFinite(phi) ||
      !Number.isFinite(spreadAuto)
    ) {
      rejected.push({
        ...reject(coin.symbol, "Spread statistics are invalid"),
        correlation: corr,
        spreadAutocorrelation: spreadAuto,
      });
      continue;
    }

    // A highly persistent ratio may not revert quickly.
    if (spreadAuto >= maxSpreadAutocorrelation) {
      rejected.push({
        ...reject(coin.symbol, "Spread is too persistent"),
        correlation: corr,
        spreadAutocorrelation: spreadAuto,
      });
      continue;
    }

    // Approximate AR(1) half-life.
    const halfLife =
      spreadAuto > 0
        ? -Math.log(2) / Math.log(spreadAuto)
        : 1;

    if (
      !Number.isFinite(halfLife) ||
      halfLife > maxHalfLifeCandles
    ) {
      rejected.push({
        ...reject(coin.symbol, "Spread reverts too slowly"),
        correlation: corr,
        spreadAutocorrelation: spreadAuto,
        halfLifeCandles: halfLife,
      });
      continue;
    }

    accepted.push({
      symbol: coin.symbol,
      accepted: true,
      correlation: corr,
      spreadAutocorrelation: spreadAuto,
      halfLifeCandles: halfLife,
      reason: "Passed correlation and spread-persistence filters",

      hedgeRatio: eg?.hedgeRatio,
      cointegrationStatistic: eg?.statistic,
    });
  }

  // Prefer coins with stronger BTC return correlation.
  accepted.sort((a, b) => b.correlation - a.correlation);

  return { accepted, rejected };
}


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




type CointegrationResult = {
  statistic: number;
  criticalValues: {
    onePercent: number;
    fivePercent: number;
    tenPercent: number;
  };
  hedgeRatio: number;
  intercept: number;
  lags: number;
  residuals: number[];
  passesApproximateFivePercent: boolean;
};

function ols(
  X: number[][],
  y: number[]
): { coefficients: number[]; residuals: number[]; sse: number } {
  const xm = new Matrix(X);
  const ym = Matrix.columnVector(y);
  const xtx = xm.transpose().mmul(xm);
  const xty = xm.transpose().mmul(ym);
  const beta = inverse(xtx).mmul(xty);

  const coefficients = beta.to1DArray();
  const residuals = y.map(
    (value, i) =>
      value -
      X[i].reduce(
        (sum, x, j) => sum + x * coefficients[j],
        0
      )
  );

  const sse = residuals.reduce(
    (sum, e) => sum + e * e,
    0
  );

  return { coefficients, residuals, sse };
}

function testCointegration(
  btcCloses: number[],
  coinCloses: number[],
  lags = 1
): CointegrationResult {
  if (
    btcCloses.length !== coinCloses.length ||
    !Number.isInteger(lags) ||
    lags < 0
  ) {
    throw new Error("Invalid series lengths or lag count");
  }

  const n = btcCloses.length;

  if (n < Math.max(10, 3 * lags + 10)) {
    throw new Error("Insufficient observations");
  }

  if (
    !btcCloses.every(p => Number.isFinite(p) && p > 0) ||
    !coinCloses.every(p => Number.isFinite(p) && p > 0)
  ) {
    throw new Error("Invalid close prices");
  }

  const x = btcCloses.map(Math.log);
  const y = coinCloses.map(Math.log);

  // Step 1: y = intercept + hedgeRatio * x
  const regression = ols(
    x.map(value => [1, value]),
    y
  );

  const [intercept, hedgeRatio] =
    regression.coefficients;

  const residuals = y.map(
    (value, i) => value - intercept - hedgeRatio * x[i]
  );

  // Step 2: ADF regression on estimated residuals.
  // Δe[t] = rho*e[t-1] + Σ gamma[j]*Δe[t-j]
  // No extra intercept: the first-stage regression
  // already included one.

  const differences = residuals.slice(1).map(
    (value, i) => value - residuals[i]
  );

  const design: number[][] = [];
  const target: number[] = [];

  for (let t = lags + 1; t < residuals.length; t++) {
    const row = [residuals[t - 1]];

    for (let j = 1; j <= lags; j++) {
      row.push(differences[t - j - 1]);
    }

    design.push(row);
    target.push(differences[t - 1]);
  }

  const adf = ols(design, target);
  const rho = adf.coefficients[0];

  // Standard OLS standard error for rho.
  const xm = new Matrix(design);
  const invXtx = inverse(xm.transpose().mmul(xm));
  const degreesOfFreedom = target.length - design[0].length;

  if (degreesOfFreedom <= 0) {
    throw new Error("Insufficient ADF regression degrees of freedom");
  }

  const variance = adf.sse / degreesOfFreedom;
  const standardError = Math.sqrt(
    variance * invXtx.get(0, 0)
  );

  if (!Number.isFinite(standardError) || standardError <= 0) {
    throw new Error("ADF statistic cannot be calculated");
  }

  const statistic = rho / standardError;

  // Asymptotic Engle-Granger critical values for
  // two I(1) series, with an intercept in the
  // cointegrating regression. These are approximate,
  // not finite-sample MacKinnon values.
  const criticalValues = {
    onePercent: -3.90,
    fivePercent: -3.34,
    tenPercent: -3.04,
  };

  return {
    statistic,
    criticalValues,
    hedgeRatio,
    intercept,
    lags,
    residuals,
    passesApproximateFivePercent:
      statistic < criticalValues.fivePercent,
  };
}




type TpSlPlan = {
  entryPriceB: number;
  takeProfitPrice: number;
  stopLossPrice: number;

  currentZScore: number;
  takeProfitZScore: number;
  stopLossZScore: number;

  expectedGrossProfitRate: number;
  expectedNetProfitRate: number;

  expectedGrossLossRate: number;
  expectedNetLossRate: number;

  reason: string;
};

type TpSlOptions = {
  window?: number;
  hedgeRatio?: number;

  // How many Z-score units toward normal for TP.
  tpZDistance?: number;

  // How many Z-score units against the trade for SL.
  slZDistance?: number;

  feeRate?: number;
  slippageRate?: number;
};

function calculateBuyBTpSl(
  assetA: { symbol: string; candles: Candle[] },
  assetB: { symbol: string; candles: Candle[] },
  options: TpSlOptions = {}
): TpSlPlan | null {
  const {
    window = 30,
    hedgeRatio = 1,
    tpZDistance = 2,
    slZDistance = 1,
    feeRate = 0.002,
    slippageRate = 0.0005,
  } = options;

  if (!Number.isInteger(window) || window < 2) {
    throw new Error("window must be an integer >= 2");
  }

  if (
    !Number.isFinite(hedgeRatio) ||
    hedgeRatio <= 0
  ) {
    throw new Error("hedgeRatio must be finite and > 0");
  }

  if (
    !Number.isFinite(tpZDistance) ||
    tpZDistance <= 0 ||
    !Number.isFinite(slZDistance) ||
    slZDistance <= 0
  ) {
    throw new Error("TP and SL distances must be > 0");
  }

  if (
    !Number.isFinite(feeRate) ||
    feeRate < 0 ||
    !Number.isFinite(slippageRate) ||
    slippageRate < 0
  ) {
    throw new Error("Invalid fee or slippage rate");
  }

  const a = assetA.candles;
  const b = assetB.candles;

  if (a.length !== b.length) {
    throw new Error("Candle arrays must have equal lengths");
  }

  if (a.length < window + 1) {
    return null;
  }

  const n = a.length;
  const spreads: number[] = [];

  for (let i = 0; i < n; i++) {
    const pa = a[i].c;
    const pb = b[i].c;

    if (
      !Number.isFinite(pa) || pa <= 0 ||
      !Number.isFinite(pb) || pb <= 0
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

  if (!Number.isFinite(std) || std < 1e-12) {
    return null;
  }

  const entryPriceB = b[n - 1].c;
  const priceA = a[n - 1].c;

  const currentZScore =
    (spreads[n - 1] - mean) / std;

  // Only valid for an upper-tail BUY_B entry.
  if (currentZScore <= 0) {
    return null;
  }

  // TP moves toward the mean.
  const takeProfitZScore =
    currentZScore - tpZDistance;

  // SL moves further away from the mean.
  const stopLossZScore =
    currentZScore + slZDistance;

  // Convert Z-scores into target spreads.
  const takeProfitSpread =
    mean + takeProfitZScore * std;

  const stopLossSpread =
    mean + stopLossZScore * std;

  // Solve spread = log(A) - hedgeRatio * log(B).
  const takeProfitPrice = Math.exp(
    (Math.log(priceA) - takeProfitSpread) /
    hedgeRatio
  );

  const stopLossPrice = Math.exp(
    (Math.log(priceA) - stopLossSpread) /
    hedgeRatio
  );

  // Both levels must be on the correct side of entry.
  if (
    !Number.isFinite(takeProfitPrice) ||
    !Number.isFinite(stopLossPrice) ||
    takeProfitPrice <= entryPriceB ||
    stopLossPrice >= entryPriceB ||
    stopLossPrice <= 0
  ) {
    return null;
  }

  const expectedGrossProfitRate =
    takeProfitPrice / entryPriceB - 1;

  const expectedGrossLossRate =
    1 - stopLossPrice / entryPriceB;

  // Approximate round-trip costs as a fraction of capital.
  const roundTripCost =
    2 * feeRate + 2 * slippageRate;

  const expectedNetProfitRate =
    expectedGrossProfitRate - roundTripCost;

  const expectedNetLossRate =
    expectedGrossLossRate + roundTripCost;

  return {
    entryPriceB,
    takeProfitPrice,
    stopLossPrice,

    currentZScore,
    takeProfitZScore,
    stopLossZScore,

    expectedGrossProfitRate,
    expectedNetProfitRate,

    expectedGrossLossRate,
    expectedNetLossRate,

    reason: "TP and SL calculated from spread mean reversion",
  };
}




type CoinFollowerResult = {
  symbol: string;
  btcCorrelation: number;
  ethCorrelation: number;
  follower: "BTC" | "ETH" | "BOTH" | "NEITHER";
};

function calculateCorrelation(
  x: number[],
  y: number[]
): number {
  if (x.length !== y.length || x.length < 3) {
    return 0;
  }

  const meanX = x.reduce((s, v) => s + v, 0) / x.length;
  const meanY = y.reduce((s, v) => s + v, 0) / y.length;

  let covariance = 0;
  let varianceX = 0;
  let varianceY = 0;

  for (let i = 0; i < x.length; i++) {
    const dx = x[i] - meanX;
    const dy = y[i] - meanY;

    covariance += dx * dy;
    varianceX += dx * dx;
    varianceY += dy * dy;
  }

  const denominator = Math.sqrt(varianceX * varianceY);

  return denominator > 0 ? covariance / denominator : 0;
}

function classifyCoinFollower(
  coin: { symbol: string; candles: Candle[] },
  btc: { symbol: string; candles: Candle[] },
  eth: { symbol: string; candles: Candle[] },
  window = 100,
  minCorrelation = 0.7
): CoinFollowerResult | null {
  if (!Number.isInteger(window) || window < 3) {
    throw new Error("window must be an integer >= 3");
  }

  if (
    !Number.isFinite(minCorrelation) ||
    minCorrelation < 0 ||
    minCorrelation > 1
  ) {
    throw new Error("minCorrelation must be between 0 and 1");
  }

  const n = Math.min(
    coin.candles.length,
    btc.candles.length,
    eth.candles.length
  );

  if (n < window + 1) return null;

  // Assumes candles are timestamp-aligned.
  const coinPrices = coin.candles.slice(-n).map(c => c.c);
  const btcPrices = btc.candles.slice(-n).map(c => c.c);
  const ethPrices = eth.candles.slice(-n).map(c => c.c);

  const logReturns = (prices: number[]) => {
    const result: number[] = [];

    for (let i = 1; i < prices.length; i++) {
      if (
        !Number.isFinite(prices[i]) ||
        !Number.isFinite(prices[i - 1]) ||
        prices[i] <= 0 ||
        prices[i - 1] <= 0
      ) {
        throw new Error("Invalid or non-positive price");
      }

      result.push(Math.log(prices[i] / prices[i - 1]));
    }

    return result;
  };

  const coinReturns = logReturns(coinPrices).slice(-window);
  const btcReturns = logReturns(btcPrices).slice(-window);
  const ethReturns = logReturns(ethPrices).slice(-window);

  const btcCorrelation = calculateCorrelation(
    coinReturns,
    btcReturns
  );

  const ethCorrelation = calculateCorrelation(
    coinReturns,
    ethReturns
  );

  const followsBTC = btcCorrelation >= minCorrelation;
  const followsETH = ethCorrelation >= minCorrelation;

  let follower: CoinFollowerResult["follower"];

  if (followsBTC && followsETH) {
    follower = "BOTH";
  } else if (followsBTC) {
    follower = "BTC";
  } else if (followsETH) {
    follower = "ETH";
  } else {
    follower = "NEITHER";
  }

  return {
    symbol: coin.symbol,
    btcCorrelation,
    ethCorrelation,
    follower,
  };
}
