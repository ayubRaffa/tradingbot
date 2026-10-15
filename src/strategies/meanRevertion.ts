import { assetStore } from "candles_Process"
import { InstrumentsState, OHLC, strategyReturn } from "types"
import { aggregate, createKey, getKeySections, IntervalToMinutes, ReadJsonFile } from "utils"

export const tradeCount = {}
const whitelist: string[] = []
ReadJsonFile("bestSymbols.mean", "strategies").then((e: string[][]) => whitelist.push(...e.flat()))


const blackList = ["BTCUSDT", "BTTCUSDT", "MOVEUSDT", "FUSDUSDT", "TUSDUSDT", "USDPUSDT", "ZECUSDT", "RLUSDUSDT", "USDDUSDT", "USDTBUSDT", "DAIUSDT", "USDCUSDT", "USDEUSDT", "BUSDT", "PYUSDT", "GUSDT", "FDUSDT", "TUSDT", "USTCUSDT"]
const candleLength = 300
const entryZ = 4
// const ZScore: Record<string, number> = {}
export function MeanReversionEntryStrategy(key: string, candleHistory: InstrumentsState[]): strategyReturn {
  try {

    const { symbol, exchange, interval } = getKeySections(key)
    if (blackList.includes(symbol)) return null
    // console.log(whitelist.length, 'whitelist')
    // if (!whitelist.includes(symbol)) return null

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
      { symbol: "BTCUSDT", candles: btcHistory.slice(-candleLength).map((e) => e.k) },
      { symbol, candles: candleHistory.slice(-candleLength).map((a) => a.k) },
      "USDT",
      {
        window: candleLength - 2,
        entryZ,
        feeRate: 0.002,
        slippageRate: 0.001,
        minNetProfitRate: 0.05 * Math.log(IntervalToMinutes(interval)) / Math.log(3),
        maxNetProfitRate: 5
      }
    );
    if (entry.signal === "BUY_B") {
      // console.log("Entry opportunity:", entry.asset);
      // ZScores[`${key}.${lastCandle.k.t}`] = entry.zScore
      // console.log("Z-score:", entry.zScore);
      return {
        Strategies: "MeanReversionEntry",
        ZScore: entry.zScore,
        ratio: ".19,.05,entry",
        periods: 150,
        candle: lastCandle,
        exitStrategy: "reversion",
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
  assetPrice: number,
  btcPrice: number,
  zScore: number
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




    // const zScore = ZScores[key]

    if (!zScore) {
      console.error("ZScore not found")
      return null
    }

    const entry2 = findMeanReversionEntry2(
      {
        symbol: "BTCUSDT",
        candles: btcHistory.slice(-candleLength).map((e) => e.k).concat({ c: assetPrice, t: 0, h: 0, v: 0, l: 0, o: 0 })
      },
      {
        symbol,
        candles: candleHistory.slice(-candleLength).map((a) => a.k).concat({ c: btcPrice, t: 0, h: 0, v: 0, l: 0, o: 0 })
      },
      "ASSET_B",
      {
        window: candleLength - 2,
        exitZ: zScore - 3,
      }
    );
    if (entry2.signal == "SELL_B") {
      console.log("Entry opportunity:", entry2.asset);
      console.log("Z-score:", entry2.zScore);
      // zScore[key] = undefined
      return true
    }





  } catch (error) {

    // console.log("🚀 ~ StrategiesV2 ~ lastHistory:", lastHistory)

    console.error('Error handling movingAverageXStrategy:', error);
    return false

  }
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
  assetA: { symbol: string; candles: OHLC[] },
  assetB: { symbol: string; candles: OHLC[] },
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
    return result(
      "BUY_A",
      assetA.symbol,
      "A is relatively cheap; buy A with USDT"
    );
  }

  if (position === "USDT" && zScore >= entryZ /* && zScore < entryZ + 1 */) {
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



// -------------------




type CoinInput = {
  symbol: string;
  candles: OHLC[];
};

type CoinFilterOptions = {
  minCorrelation?: number;
  maxSpreadAutocorrelation?: number;
  maxHalfLifeCandles?: number;
  minCandles?: number;
};

type CoinFilterResult = {
  symbol: string;
  accepted: boolean;
  correlation: number;
  spreadAutocorrelation: number;
  halfLifeCandles: number;
  reason: string;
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
    maxSpreadAutocorrelation <= 0 ||
    maxSpreadAutocorrelation >= 1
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
    candles: OHLC[]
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

    const closes = coin.candles.map((c) => c.c);
    const returns = closes
      .slice(1)
      .map((price, i) =>
        Math.log(price / closes[i])
      );

    const corr = correlation(returns, btcReturns);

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

    // Test the coin/BTC log-price ratio for persistence.
    // This is a screening heuristic, not a cointegration test.
    const spread = closes.map(
      (price, i) =>
        Math.log(price) - Math.log(btcCloses[i])
    );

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
    });
  }

  // Prefer coins with stronger BTC return correlation.
  accepted.sort((a, b) => b.correlation - a.correlation);

  return { accepted, rejected };
}