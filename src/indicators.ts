/**
 * Technical indicators for breakout detection
 */


// import { KAMA_STORE } from 'candles_Process';
import { tripleKamaStore } from 'candles_Process';
import { BollingerBand, EntryOptions2, EntrySignal2, OHLC, OHLCT, SingleKAMAState, TripleKAMAState } from './types';


export function calculateRSI(prices: number[], period: number = 14): number | null {
  if (prices.length < period + 1) {
    return null;
  }

  const gains: number[] = [];
  const losses: number[] = [];

  // Calculate gains and losses
  for (let i = 1; i < prices.length; i++) {
    const change = prices[i] - prices[i - 1];

    gains.push(change > 0 ? change : 0);
    losses.push(change < 0 ? Math.abs(change) : 0);
  }

  // Initial averages
  let avgGain =
    gains.slice(0, period).reduce((sum, value) => sum + value, 0) / period;

  let avgLoss =
    losses.slice(0, period).reduce((sum, value) => sum + value, 0) / period;

  // Wilder's smoothing
  for (let i = period; i < gains.length; i++) {
    avgGain = (avgGain * (period - 1) + gains[i]) / period;
    avgLoss = (avgLoss * (period - 1) + losses[i]) / period;
  }

  // No losses = maximum RSI
  if (avgLoss === 0) {
    return 100;
  }

  const rs = avgGain / avgLoss;

  return 100 - 100 / (1 + rs);
}

export function toHeikenAshy(candles: OHLCT[]): OHLC {
  if (candles.length === 0) throw new Error("No candle data");

  const prevCandles = [...candles].slice(-10)

  let haOpen = (prevCandles[0].o + prevCandles[0].c) / 2;
  let haClose = (prevCandles[0].o + prevCandles[0].h + prevCandles[0].l + prevCandles[0].c) / 4;
  let haHigh = Math.max(prevCandles[0].h, haOpen, haClose);
  let haLow = Math.min(prevCandles[0].l, haOpen, haClose);

  for (let i = 1; i < prevCandles.length; i++) {
    const { o, h, l, c } = prevCandles[i];
    haClose = (o + h + l + c) / 4;
    haOpen = (haOpen + haClose) / 2;
    haHigh = Math.max(h, haOpen, haClose);
    haLow = Math.min(l, haOpen, haClose);
  }

  return { o: haOpen, h: haHigh, l: haLow, c: haClose };
}
export function calculateSMAList(prices: number[], period: number, n: number = prices.length): number[] {
  if (prices.length < period) return [];

  const smas: number[] = [];

  // Calculate the SMA for every valid window from the start
  for (let i = period - 1; i < prices.length; i++) {
    const window = prices.slice(i - period + 1, i + 1);
    const sum = window.reduce((total, price) => total + price, 0);
    smas.push(sum / period);
  }

  // Return only the last n SMA values requested
  return smas.slice(-n);
}


/**
 * Calculates Simple Moving Average (SMA)
 */
export function calculateSMA(prices: number[], period: number): number {
  if (prices.length < period) return 0;

  const sum = prices.slice(-period).reduce((total, kline) => total + kline, 0);
  return sum / period;
}

/**
 * Calculates Exponential Moving Average (EMA)
 */
export function calculateEMA(data: number[], period: number): number[] {
  const k = 2 / (period + 1);
  const ema: number[] = [];
  let prevEma: number | null = null;

  for (let i = 0; i < data.length; i++) {
    const val = data[i];
    if (prevEma == null) prevEma = val;
    else prevEma = val * k + prevEma * (1 - k);
    ema.push(prevEma);
  }

  return ema;
}



export function getEMA(
  ohlc: OHLCT[],
  length: number,
  prevEMA?: number
): number {
  const k = 2 / (length + 1);

  const prices = ohlc.map(e => e.c)

  // if previous EMA is known, update it with the last price
  if (prevEMA !== undefined) {
    const lastPrice = prices[prices.length - 1];
    return (lastPrice - prevEMA) * k + prevEMA;
  }

  // otherwise compute full EMA (TradingView style)
  if (prices.length < length) {
    return null
    throw new Error("Not enough data");
  }
  let ema = prices.slice(0, length).reduce((a, b) => a + b, 0) / length;
  for (let i = length; i < prices.length; i++) {
    ema = (prices[i] - ema) * k + ema;
  }
  return +(ema).toFixed(10);
}


export function calculateATR_Wilders(kline: OHLCT[], period = 14): number {
  if (kline.length < period + 1) {
    // console.log("🚀 ~ calculateATR_Wilders ~ kline.length:", kline.length)
    return null
    throw new Error("Not enough data to compute ATR");
  }

  const trueRanges: number[] = [];

  for (let i = 1; i < kline.length; i++) {
    const high = kline[i].h;
    const low = kline[i].l;
    const prevClose = kline[i - 1].c;

    const tr1 = high - low;
    const tr2 = Math.abs(high - prevClose);
    const tr3 = Math.abs(low - prevClose);

    trueRanges.push(Math.max(tr1, tr2, tr3));
  }

  // First ATR = simple average of first N TRs
  let atr = trueRanges.slice(0, period).reduce((s, v) => s + v, 0) / period;

  // Wilder smoothing for the rest
  for (let i = period; i < trueRanges.length; i++) {
    atr = (atr * (period - 1) + trueRanges[i]) / period;
  }

  return atr;
}


// export function createDualKAMAState({
//   cS, cL,
//   fastS, slowS,
//   fastL, slowL,
//   sameAlpha = false,
//   useLog = false
// }): DualKAMAState {

//   const fSC_S = 2 / (fastS + 1);
//   const sSC_S = 2 / (slowS + 1);

//   const fastLFinal = sameAlpha ? fastS : fastL;
//   const slowLFinal = sameAlpha ? slowS : slowL;

//   const fSC_L = 2 / (fastLFinal + 1);
//   const sSC_L = 2 / (slowLFinal + 1);

//   const createK = (c: number, fSC: number, sSC: number): SingleKAMAState => ({
//     c,
//     fSC: fSC,
//     sSC: sSC,
//     lK: undefined,
//     prices: []
//   });

//   return {
//     s: createK(cS, fSC_S, sSC_S),
//     l: createK(cL, fSC_L, sSC_L),
//     log: useLog
//   };
// }
// function updateSingleKAMA(state: SingleKAMAState, price: number, useLog: boolean) {
//   const src = useLog ? Math.log(price) : price;

//   state.prices.push(src);
//   if (state.prices.length > state.c + 1) state.prices.shift();

//   // first tick → initialize
//   if (state.lK === undefined) {
//     state.lK = src;
//     return useLog ? Math.exp(src) : src;
//   }

//   const arr = state.prices;
//   const len = arr.length;

//   const change = Math.abs(arr[len - 1] - arr[Math.max(0, len - 1 - state.c)]);

//   let vol = 0;
//   for (let i = 1; i < len; i++) vol += Math.abs(arr[i] - arr[i - 1]);

//   const er = vol !== 0 ? change / vol : 0;
//   const sc = Math.pow(er * (state.fSC - state.sSC) + state.sSC, 2);

//   state.lK = state.lK + sc * (src - state.lK);

//   return useLog ? Math.exp(state.lK) : state.lK;
// }
// export function nextDualKAMA(key: string, price: number) {
//   const state = KAMA_STORE.get(key);
//   if (!state) throw new Error(`KAMA state not found: ${key}`);

//   return {
//     KamaS: updateSingleKAMA(state.s, price, state.log),
//     KamaL: updateSingleKAMA(state.l, price, state.log)
//   };
// }


function updateSingleKAMA(
  state: SingleKAMAState,
  price: number,
  useLog: boolean
): number | null {
  const p = useLog ? Math.log(price) : price

  state.prices.push(p)
  if (state.prices.length > state.er + 1) {
    state.prices.shift()
  }

  if (state.prices.length < state.er + 1) {
    state.prev = p
    return null
  }

  const change = Math.abs(
    state.prices[state.prices.length - 1] -
    state.prices[0]
  )

  let volatility = 0
  for (let i = 1; i < state.prices.length; i++) {
    volatility += Math.abs(
      state.prices[i] - state.prices[i - 1]
    )
  }

  const er = volatility === 0 ? 0 : change / volatility
  const sc =
    Math.pow(er * (state.fSC - state.sSC) + state.sSC, 2)

  if (state.k === null) {
    state.k = p
  } else {
    state.k = state.k + sc * (p - state.k)
  }

  state.prev = p
  return useLog ? Math.exp(state.k) : state.k
}

export function createTripleKAMAState({
  p1,
  p2,
  p3,
  useLog = false,
}: {
  p1: { fast: number; slow: number; er: number }
  p2: { fast: number; slow: number; er: number }
  p3: { fast: number; slow: number; er: number }
  useLog?: boolean
}): TripleKAMAState {
  const create = (p: { fast: number; slow: number; er: number }): SingleKAMAState => ({
    k: null,
    prev: null,
    fSC: 2 / (p.fast + 1),
    sSC: 2 / (p.slow + 1),
    er: p.er,
    prices: [],
  })

  return {
    k1: create(p1),
    k2: create(p2),
    k3: create(p3),
    useLog,
  }
}

export function nextTripleKAMA(key: string, price: number) {
  const state = tripleKamaStore.get(key)
  if (!state) return null

  return {
    kama1: updateSingleKAMA(state.k1, price, state.useLog),
    kama2: updateSingleKAMA(state.k2, price, state.useLog),
    kama3: updateSingleKAMA(state.k3, price, state.useLog),
  }
}


/**
 * Calculate ATR Percentile
 * @param atrValues - historical ATR values (lookback window)
 * @param currentATR - latest ATR value
 * @returns percentile (0–100)
 */
export function calculateATRPercentile(
  atrValues: number[],
  currentATR: number
): number | null {
  if (!atrValues.length) return null;

  let count = 0;

  for (const atr of atrValues) {
    if (atr < currentATR) count++;
  }

  return (count / atrValues.length) * 100;
}

export function rangeEfficiencyRatio(
  k: OHLC[],
  period: number
): number | null {

  const closes = k.map((e) => e.c)
  const lows = k.map((e) => e.l)
  const highs = k.map((e) => e.h)

  if (
    highs.length <= period ||
    lows.length <= period ||
    closes.length <= period
  ) {
    return null;
  }

  const end = closes.length - 1;
  const start = end - period;

  // Net direction
  const direction = Math.abs(closes[end] - closes[start]);

  // Intrabar noise
  let noise = 0;
  for (let i = start + 1; i <= end; i++) {
    noise += highs[i] - lows[i];
  }

  if (noise === 0) return 0;

  return direction / noise;
}

export function calculateEfficiencyRatio(
  closes: number[],
  period: number
): number | null {
  if (closes.length < period + 1) return null;

  const end = closes.length - 1;
  const start = end - period;

  const direction = Math.abs(closes[end] - closes[start]);

  let volatility = 0;
  for (let i = start; i < end; i++) {
    volatility += Math.abs(closes[i + 1] - closes[i]);
  }

  return volatility === 0 ? 0 : direction / volatility;
}



//! ---------------------------//

export interface Swing {
  index: number;
  value: number;
};
type TrendLine = {
  slope: number;
  intercept: number;
  from: number;
  to: number;
};

export function findSwings(data: OHLCT[], lookback = 2) {
  const swingHighs: Swing[] = [];
  const swingLows: Swing[] = [];

  for (let i = lookback; i < data.length - lookback; i++) {
    let isHigh = true;
    let isLow = true;

    for (let j = 1; j <= lookback; j++) {
      if (data[i].h <= data[i - j].h || data[i].h <= data[i + j].h) {
        isHigh = false;
      }
      if (data[i].l >= data[i - j].l || data[i].l >= data[i + j].l) {
        isLow = false;
      }
    }

    if (isHigh) swingHighs.push({ index: i, value: data[i].h });
    if (isLow) swingLows.push({ index: i, value: data[i].l });
  }

  return { swingHighs, swingLows };
}
function buildTrendLine(swings: Swing[]): TrendLine | null {
  if (swings.length < 2) return null;

  let sumX = 0, sumY = 0, sumXY = 0, sumXX = 0;
  const n = swings.length;

  for (const p of swings) {
    sumX += p.index;
    sumY += p.value;
    sumXY += p.index * p.value;
    sumXX += p.index * p.index;
  }

  const slope = (n * sumXY - sumX * sumY) / (n * sumXX - sumX * sumX);
  const intercept = (sumY - slope * sumX) / n;

  return {
    slope,
    intercept,
    from: swings[0].index,
    to: swings[swings.length - 1].index
  };
}
export function generateChannel(
  swingHighs: Swing[],
  swingLows: Swing[]
) {
  const resistance = buildTrendLine(swingHighs);
  const support = buildTrendLine(swingLows);

  if (!support || !resistance) return null;

  return { support, resistance };
}
function priceOnLine(line: TrendLine, index: number): number {
  return line.slope * index + line.intercept;
}
type Breakout = "UP" | "DOWN" | "NONE";

export function detectBreakout(
  closePrice: number,
  index: number,
  channel: { support: TrendLine; resistance: TrendLine },
  tolerance = 0
): Breakout {
  const supportPrice = priceOnLine(channel.support, index);
  const resistancePrice = priceOnLine(channel.resistance, index);

  if (closePrice > resistancePrice + tolerance) return "UP";
  if (closePrice < supportPrice - tolerance) return "DOWN";

  return "NONE";
}
export function isValidPattern(
  support: TrendLine,
  resistance: TrendLine,
  atr: number
): boolean {
  // Support must be below resistance
  const startGap =
    priceOnLine(resistance, support.from) -
    priceOnLine(support, support.from);

  const endGap =
    priceOnLine(resistance, support.to) -
    priceOnLine(support, support.to);

  return startGap > 0 && endGap > 0 && endGap < atr * 2;
}


export function computeBollingerBand(
  closes: number[],
  period: number,
  stdDevMultiplier: number,
): BollingerBand | null {
  if (closes.length < period) return null;

  const slice = closes.slice(-period);
  // const closes = slice.map(c => c.c);
  const ma = calculateSMA(closes, period)

  const variance =
    slice.reduce((sum, c) => sum + Math.pow(c - ma, 2), 0) / period;

  const stdDev = Math.sqrt(variance);

  return {
    ma,
    upper: ma + stdDevMultiplier * stdDev,
    lower: ma - stdDevMultiplier * stdDev
  };
}

export function findMeanReversionEntry2(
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
    maxZScore = 10,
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
    signal: EntrySignal2["signal"],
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

  if (position === "USDT" && zScore >= entryZ && zScore < entryZ + maxZScore) {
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