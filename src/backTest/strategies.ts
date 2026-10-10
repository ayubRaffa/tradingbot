import { BOT_CONFIG } from "config"
import { calculateRSI, getEMA } from "indicators"
import { InstrumentsState, OHLCT, Strategies } from "types"
import { aggregate, getSortDirection, IntervalToMinutes, sumGroups } from "utils"
import { entries } from "./main"

export const tradeCount = {}
// const m: Record<string, number> = {}
// const mm: Record<string, number> = {}
// const mmm: Record<string, number> = {}
// const mmmm: Record<string, number> = {}


const blackList = ["BTCUSDT", "BTTCUSDT", "MOVEUSDT", "FUSDUSDT", "USDPUSDT", "ZECUSDT", "RLUSDUSDT", "USDDUSDT", "USDTBUSDT", "DAIUSDT", "USDCUSDT", "USDEUSDT", "BUSDT", "PYUSDT", "GUSDT", "FDUSDT", "TUSDT", "USTCUSDT"]
const whitelist = [/* "BTCUSDT", */  "ETHUSDT", "XRPUSDT", "SOLUSDT", "BNBUSDT", "DOGEUSDT", "ONGUSDT",
  "SUIUSDT", "TRXUSDT", "PUMPUSDT", "PEPEUSDT", "BMTUSDT", "SNDKBUSDT", "ZECUSDT", "TRUMPUSDT", "ENAUSDT", "TUTUSDT",
  "PYTHUSDT", "LINKUSDT", "ADAUSDT", "LTCUSDT", "NEARUSDT", "XAUTUSDT", "TAOUSDT", "WLDUSDT",
  "PENGUUSDT", "BICOUSDT", "CRCLBUSDT", "AAVEUSDT", "XPLUSDT", "FDUSDUSDT", "XLMUSDT", "POLUSDT",
  "UNIUSDT", "EDENUSDT", "ZROUSDT", "EURIUSDT", "PORTALUSDT", "EURUSDT", "PAXGUSDT", "PROMUSDT", "SPCXBUSDT",
  "AVAXUSDT", "ONTUSDT", "HBARUSDT", "FETUSDT", "FFUSDT", "GRAMUSDT"  /**/]
// export async function StrategiesV2(symbol: string, candleHistory: InstrumentsState[]): Promise<Strategies["name"][]> {
//   if (blackList.includes(symbol)) return []
//   if (whitelist.includes(symbol)) return []



//   const results = []

//   const minutes = IntervalToMinutes(BOT_CONFIG.BACK_TEST_INTERVAL)

//   const threshold =
//     minutes <= 60
//       ? .05
//       : minutes <= 240
//         ? .2
//         : .25

//   const [lastHistory, secondHistory, third] = candleHistory.slice(-4).reverse()




//   try {



//     if (!third.inds || !lastHistory.k.c || !lastHistory.inds.atr)
//       return []


//     if (candleHistory.length < 200) return []

//     const Ks = candleHistory.map((e) => e.k)

//     const { c, o } = lastHistory.k


//     const multi = Math.max((1440 / 2) / minutes)

//     const { c: lowC, o: lowO, v: lowV } = aggregate(Ks.slice(-3 * multi))
//     const { c: medC, o: medO, l: medL, h: medH } = aggregate(Ks.slice(-50 * multi, -3 * multi))
//     // const { c: highC, o: highO } = aggregate(Ks.slice(-100, -21))
//     // const c = sumGroups(Ks.slice(-120), 12)

//     if (
//       lowO > lowC &&
//       !candleHistory.slice(-20 * multi, -3 * multi - 1)
//         .find((e) => e.inds?.atr * 9 > (lowO - lowC))
//       &&
//       medL > lowC
//     ) {

//       results.push("ssss")
//     }

//     if (
//       lowO > lowC &&
//       !candleHistory.slice(-20 * multi, -3 * multi - 1)
//         .find((e) => e.inds?.atr * 5 > (lowO - lowC))
//       &&
//       medL > lowC
//     ) {
//       const sum = sumGroups(Ks, Math.min(18, 2 * multi))
//       const rsi = calculateRSI(sum.map((e) => e.c))
//       if (rsi < 25) {
//         results.push("rsi")
//       }
//     }



//     return results




//   } catch (error) {

//     // console.log("🚀 ~ StrategiesV2 ~ lastHistory:", lastHistory)

//     console.error('Error handling movingAverageXStrategy:', error);
//     return results

//   }
// }
let btc: OHLCT[]
const entryZ = 4
const candleLength = 300

const ZScores: Record<string, number> = {}
export async function StrategiesV2(symbol: string, candleHistory: InstrumentsState[]): Promise<Strategies["name"][]> {
  if (blackList.includes(symbol)) return []
  // if (!whitelist.includes(symbol)) return []
  const results = []
  try {

    const btcHistory = entries.slice(0).find((e) => e[0] === `${BOT_CONFIG.BACK_TEST_INTERVAL}.BTCUSDT`)?.[1]
    if (!btcHistory) {
      console.count("btc not found")
      return []
    }

    const lastCandle = candleHistory[candleHistory.length - 1]

    const btcIndex = btcHistory.findIndex((e) => Math.floor(e.k.t / 1_000) === Math.floor(lastCandle.k.t / 1_000))

    if (btcIndex === -1) {
      console.count("timestamp not match")
      return []
    }

    btc = btcHistory.slice(0, btcIndex + 1).map((e) => e.k)



    if (candleHistory.length < candleLength) return []


    const result = filterCoinsFollowingBTC(
      { symbol: "BTCUSDT", candles: btc.slice(-25, -5) },
      [
        { symbol, candles: candleHistory.slice(-25, -5).map((a) => a.k) }
      ],
      {
        minCorrelation: 0.75,
        maxSpreadAutocorrelation: 0.95,
        maxHalfLifeCandles: 10,
        // minCandles: 22,
      }
    );
    if (result.accepted.length) {
      const entry2 = findMeanReversionEntry2(
        { symbol: "BTCUSDT", candles: btc.slice(-candleLength) },
        { symbol, candles: candleHistory.slice(-candleLength).map((a) => a.k) },
        "USDT",
        {
          window: candleLength - 5,
          entryZ: entryZ - 1,
        }
      );
      if (entry2.signal === "BUY_B") {
        ZScores[`${symbol}.${lastCandle.k.t}`] = entry2.zScore
        // console.log("🚀 ~ StrategiesV2 ~ entry2:", entry2)
        // console.log(symbol);
        return ["CoinsFollowingBTC"]
      }
    }


    const entry2 = findMeanReversionEntry2(
      { symbol: "BTCUSDT", candles: btc.slice(-candleLength) },
      { symbol, candles: candleHistory.slice(-candleLength).map((a) => a.k) },
      "USDT",
      {
        window: candleLength - 5,
        entryZ: entryZ,
      }
    );
    if (entry2.signal === "BUY_B") {
      ZScores[`${symbol}.${lastCandle.k.t}`] = entry2.zScore
      // console.log(symbol);
      // console.log("🚀 ~ StrategiesV2 ~ entry2:", entry2)
      return ["MeanReversionEntry"]
    }

    return results

  } catch (error) {
    console.error('Error handling movingAverageXStrategy:', error);
    return results
  }
}

export function ExitStrategiesV2(symbol: string, t: number, entryCandleT: number): "forget" | "sell" {
  // if (!whitelist.includes(symbol)) return []

  const assetHistory = entries.find((e) => e[0] === `${BOT_CONFIG.BACK_TEST_INTERVAL}.${symbol}`)?.[1]
  const candleIndex = assetHistory?.findIndex((e) => e.k.t === t)
  const candleHistory = assetHistory.slice(0, candleIndex + 1)

  const btcHistory = entries.find((e) => e[0] === `${BOT_CONFIG.BACK_TEST_INTERVAL}.BTCUSDT`)?.[1]
  if (!btcHistory) {
    console.count("btc not found ExitStrategiesV2")
    return "forget"
  }
  const btcIndex = btcHistory?.findIndex((e) => Math.floor(e.k.t / 1_000) === Math.floor(candleHistory[candleHistory.length - 1].k.t / 1_000))
  btc = btcHistory.slice(0, btcIndex + 1).map((e) => e.k)

  if (!btcIndex) {
    console.count("timestamp not match ExitStrategiesV2")
    return "forget"
  }



  try {

    if (candleHistory.length < candleLength) {
      return "forget"
    }

    const zScore = ZScores[`${symbol}.${entryCandleT}`]

    if (!zScore) {
      console.error("ZScore not found")
      return "forget"
    }

    const entry2 = findMeanReversionEntry2(
      { symbol: "BTCUSDT", candles: btc.slice(-candleLength) },
      { symbol, candles: candleHistory.slice(-candleLength).map((a) => a.k) },
      "ASSET_B",
      {
        window: candleLength - 5,
        exitZ: zScore - .5,
      }
    );


    if (entry2.signal == "SELL_B") {
      return "sell"
    }

    const entry3 = findMeanReversionEntry2(
      { symbol: "BTCUSDT", candles: btc.slice(-candleLength) },
      { symbol, candles: candleHistory.slice(-candleLength).map((a) => a.k) },
      "USDT",
      {
        window: candleLength - 5,
        entryZ: zScore + .5,
      }
    );
    if (entry3.signal == "BUY_B") {
      return "sell"
    }


    // ZScores[`${symbol}.${entryCandleT}`] = undefined



  } catch (error) {

    // console.log("🚀 ~ StrategiesV2 ~ lastHistory:", lastHistory)

    console.error('Error handling movingAverageXStrategy:', error);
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


type SpotPosition = "USDT" | "ASSET_A" | "ASSET_B";

type SpotSignal = "BUY_A" | "BUY_B" | "SELL_A" | "SELL_B" | "HOLD";

type EntryOptions2 = {
  window?: number;
  entryZ?: number;
  exitZ?: number;
  hedgeRatio?: number;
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