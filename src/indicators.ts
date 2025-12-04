/**
 * Technical indicators for breakout detection
 */


import { KAMA_STORE } from 'candles_Process';
import { BollingerBand, DualKAMAState, OHLC, OHLCVT, SingleKAMAState } from './types';



function safeAvg(arr: number[]): number {
  if (!arr.length) return 0;
  return arr.reduce((s, x) => s + x, 0) / arr.length;
}


export function toHeikenAshy(candles: OHLCVT[]): OHLC {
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


export function computeADX(
  candlesArr: OHLCVT[],
  period = 14
): { adx: number; trend: "bullish" | "bearish" | "range" } {
  const data = candlesArr.slice();
  if (data.length < period + 2) {
    return { adx: 0, trend: "range" };
  }

  // 1) compute TR, +DM, -DM
  const TR: number[] = [];
  const plusDM: number[] = [];
  const minusDM: number[] = [];

  for (let i = 1; i < data.length; i++) {
    const cur = data[i];
    const prev = data[i - 1];
    const highDiff = cur.h - prev.h;
    const lowDiff = prev.l - cur.l;

    const tr = Math.max(
      cur.h - cur.l,
      Math.abs(cur.h - prev.c),
      Math.abs(cur.l - prev.c)
    );
    TR.push(tr);

    plusDM.push(highDiff > lowDiff && highDiff > 0 ? highDiff : 0);
    minusDM.push(lowDiff > highDiff && lowDiff > 0 ? lowDiff : 0);
  }

  // 2) Wilder smoothing
  let atr = TR.slice(0, period).reduce((s, x) => s + x, 0);
  let smPlusDM = plusDM.slice(0, period).reduce((s, x) => s + x, 0);
  let smMinusDM = minusDM.slice(0, period).reduce((s, x) => s + x, 0);

  const DXs: number[] = [];
  let lastPlusDI = 0;
  let lastMinusDI = 0;

  for (let i = period; i < TR.length; i++) {
    atr = atr - atr / period + TR[i];
    smPlusDM = smPlusDM - smPlusDM / period + plusDM[i];
    smMinusDM = smMinusDM - smMinusDM / period + minusDM[i];

    lastPlusDI = (smPlusDM / atr) * 100;
    lastMinusDI = (smMinusDM / atr) * 100;
    const diff = Math.abs(lastPlusDI - lastMinusDI);
    const sum = lastPlusDI + lastMinusDI;
    const dx = sum === 0 ? 0 : (diff / sum) * 100;
    DXs.push(dx);
  }

  if (DXs.length < period) {
    return { adx: safeAvg(DXs), trend: "range" };
  }

  let adx = DXs.slice(0, period).reduce((s, x) => s + x, 0) / period;
  for (let i = period; i < DXs.length; i++) {
    adx = (adx * (period - 1) + DXs[i]) / period;
  }

  // Decide trend
  let trend: "bullish" | "bearish" | "range";
  if (adx < 25) {
    trend = "range";
  } else if (lastPlusDI > lastMinusDI) {
    trend = "bullish";
  } else {
    trend = "bearish";
  }

  return { adx, trend };
}


export function computeRSI_List(closes: number[], period = 14): number[] {
  const rsi: number[] = []
  let gain = 0
  let loss = 0

  for (let i = 1; i <= period; i++) {
    const change = closes[i] - closes[i - 1]
    if (change >= 0) gain += change
    else loss -= change
  }

  gain /= period
  loss /= period
  rsi[period] = 100 - 100 / (1 + gain / (loss || 1e-9))

  for (let i = period + 1; i < closes.length; i++) {
    const change = closes[i] - closes[i - 1]
    const up = change > 0 ? change : 0
    const down = change < 0 ? -change : 0
    gain = (gain * (period - 1) + up) / period
    loss = (loss * (period - 1) + down) / period
    const rs = gain / (loss || 1e-9)
    rsi[i] = 100 - 100 / (1 + rs)
  }

  return rsi
}
export function computeStochRSI_Last(
  closes: number[],
  // rsiValues: number[],
  rsiPeriod = 14,
  stochPeriod = 14,
  kSmoothing = 3,
  dSmoothing = 3
): {
  stochRSI: number | null;
  k: number | null;
  d: number | null;
  signal: "bullish" | "bearish" | "neutral";
  rsi: number[]
} {

  // --- Step 1: Get RSI values ---
  const rsiValues = computeRSI_List(closes, rsiPeriod);

  if (closes.length < rsiPeriod + stochPeriod) {
    console.error("Not enough data to calculate StochRSI");
    return { stochRSI: null, k: null, d: null, signal: "neutral", rsi: rsiValues };
  }



  // --- Step 2: Compute StochRSI for each RSI value ---
  const stochRSI: number[] = [];
  for (let i = stochPeriod; i < rsiValues.length; i++) {
    // const slice = rsiValues.slice(i - stochPeriod, i);
    const slice = rsiValues.slice(i - stochPeriod + 1, i + 1);
    const minRSI = Math.min(...slice);
    const maxRSI = Math.max(...slice);
    const currentRSI = rsiValues[i];
    const value =
      maxRSI === minRSI ? 0 : (currentRSI - minRSI) / (maxRSI - minRSI);
    stochRSI.push(value);
  }

  if (stochRSI.length < Math.max(kSmoothing, dSmoothing)) {
    return { stochRSI: null, k: null, d: null, signal: "neutral", rsi: rsiValues };
  }

  // --- Step 3: Helper to compute SMA ---
  const SMA = (arr: number[], len: number) =>
    arr.map((_, i, a) =>
      i < len - 1
        ? NaN
        : a.slice(i - len + 1, i + 1).reduce((s, v) => s + v, 0) / len
    );

  // --- Step 4: Smooth for %K and %D ---
  const kArr = SMA(stochRSI, kSmoothing);
  const dArr = SMA(kArr, dSmoothing);

  const lastStochRSI = stochRSI[stochRSI.length - 1];
  const lastK = kArr[kArr.length - 1];
  const lastD = dArr[dArr.length - 1];

  // --- Step 5: Simple signal logic (optional) ---
  let signal: "bullish" | "bearish" | "neutral" = "neutral";

  if (lastK !== undefined && lastD !== undefined) {
    if (lastK > lastD/*  && lastK < 0.6 */) signal = "bullish";
    else if (lastK < lastD /* && lastK > 0.4 */) signal = "bearish";
  }

  return {
    stochRSI: lastStochRSI,
    k: lastK,
    d: lastD,
    signal,
    rsi: rsiValues
  };
}


export function computeRSI(candles: OHLCVT[], period = 14, N = 0,) {
  const kline = candles.slice(0, candles.length - N)
  if (kline.length < period + 1) return null;

  let gains = 0;
  let losses = 0;

  for (let i = kline.length - period; i < kline.length; i++) {
    const change = candles[i].c - candles[i - 1].c;
    if (change > 0) gains += change;
    else losses -= change; // negative
  }

  const avgGain = gains / period;
  const avgLoss = losses / period;

  if (avgLoss === 0) return { rsi: 100, avgGain, avgLoss };
  const rs = avgGain / avgLoss;
  return { rsi: 100 - 100 / (1 + rs), avgGain, avgLoss }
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

export function getSMMA(
  ohlc: OHLCVT[],
  length: number,
  prevSMMA?: number
): number {
  const prices = ohlc.map(e => e.c)
  // update mode: use previous SMMA and latest price
  if (prevSMMA !== undefined) {
    const lastPrice = prices[prices.length - 1];
    return ((prevSMMA * (length - 1)) + lastPrice) / length;
  }

  // full calculation mode (TradingView style)
  if (prices.length < length) {
    return null
    throw new Error("Not enough data");
  }

  // seed with SMA of first 'length' prices
  let smma = prices.slice(0, length).reduce((a, b) => a + b, 0) / length;

  // apply smoothing for the rest
  for (let i = length; i < prices.length; i++) {
    smma = ((smma * (length - 1)) + prices[i]) / length;
  }

  return +smma.toFixed(10);
}



export function getEMA(
  ohlc: OHLCVT[],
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


export function calculateATR_Wilders(kline: OHLCVT[], period = 14): number {
  if (kline.length < period + 1) {
    console.log("🚀 ~ calculateATR_Wilders ~ kline.length:", kline.length)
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


export function computeBollingerBand(
  candles: OHLCVT[],
  period: number,
  stdDevMultiplier = 2
): BollingerBand | null {
  if (candles.length < period) {
    return
  };

  const slice = candles.slice(-period);
  const closes = slice.map(c => c.c);

  const sma = closes.reduce((a, b) => a + b, 0) / period;

  const variance =
    closes.reduce((sum, c) => sum + Math.pow(c - sma, 2), 0) / period;
  const stdDev = Math.sqrt(variance);

  return {
    sma,
    upper: sma + stdDevMultiplier * stdDev,
    lower: sma - stdDevMultiplier * stdDev,
  };
}
export function computeBollingerBandVWMA(candles: OHLCVT[], period: number, stdDevMultiplier = 2.3): BollingerBand | null {
  // const period = BOT_CONFIG.BOLLINGER_PERIOD;
  // const stdDevMultiplier = BOT_CONFIG.STD_DEV_MULTIPLIER;


  if (candles.length < period) {
    return null;
  }

  const slice = candles.slice(-period);

  // --- VWMA calculation ---
  const weightedSum = slice.reduce((sum, c) => sum + c.c * c.v, 0);
  const volumeSum = slice.reduce((sum, c) => sum + c.v, 0);
  const vwma = weightedSum / volumeSum;

  // --- Standard deviation (use VWMA as mean) ---
  const variance =
    slice.reduce((sum, c) => sum + Math.pow(c.c - vwma, 2), 0) / period;
  const stdDev = Math.sqrt(variance);

  return {
    sma: vwma, // or rename to 'vwma' if you prefer
    upper: vwma + stdDevMultiplier * stdDev,
    lower: vwma - stdDevMultiplier * stdDev,
  };
}




export function calculateEfficiencyRatio(closes: number[], period: number): number | null {
  if (closes.length <= period) return null;

  // const closes = data.map(d => d.c);

  const end = closes.length - 1;
  const start = end - period;

  // Kaufman's direction
  const direction = Math.abs(closes[end] - closes[start]);

  // Kaufman's volatility
  let volatility = 0;
  for (let i = start; i < end; i++) {
    volatility += Math.abs(closes[i + 1] - closes[i]);
  }

  if (volatility === 0) return 0;
  return +(direction / volatility).toFixed(2);
}



export function calcFDI(closes: number[], N: number): number {
  const size = closes.length;
  if (size < N) return NaN;

  const slice = closes.slice(size - N);
  let hh = -Infinity;
  let ll = Infinity;

  for (let i = 0; i < N; i++) {
    const c = slice[i];
    if (c > hh) hh = c;
    if (c < ll) ll = c;
  }

  const range = hh - ll;
  if (range === 0) return NaN;

  let length = 0;
  const invN2 = 1 / (N * N);

  // diff[i] uses close[i] not normalized index
  // TradingView loops i = 1 → N-1 (1-based), so here 0 → N-2
  const diff: number[] = new Array(N);
  for (let i = 0; i < N; i++) {
    diff[i] = (slice[i] - ll) / range;
  }

  for (let i = 0; i < N - 1; i++) {
    const d = diff[i] - diff[i + 1];
    length += Math.sqrt(d * d + invN2);
  }

  return 1 + (Math.log(length) + Math.log(2)) / Math.log(2 * N);
}


export function computeKAMASimple(
  { closes, options }: {
    closes: number[]; options:
    {
      length: number;        // cS
      fastLength: number;    // fast alpha length
      slowLength: number;    // slow alpha length
      mode: "raw" | "log" | "custom";  // "raw" | "log" | "custom"
      source?: number[];     // optional custom price array
    };
  }): number | null {
  const { length, fastLength, slowLength, mode, source } = options;

  if (closes.length < length + 2) return null;

  // --- STEP 1: Choose the input source ---
  let src: number[];

  if (mode === "custom") {
    if (!source || source.length !== closes.length) {
      throw new Error("Custom source missing or length mismatch.");
    }
    src = [...source];
  } else if (mode === "log") {
    src = closes.map(c => Math.log(c));
  } else {
    src = [...closes];
  }

  // --- STEP 2: Precompute smoothing constants ---
  const fastSC = 2 / (fastLength + 1);
  const slowSC = 2 / (slowLength + 1);

  let kamaPrev = src[0];

  // Loop over full series (same as TradingView security/lookahead_on)
  for (let i = 1; i < src.length; i++) {
    const c = length;
    const i0 = i - c;

    // if not enough history → treat like TV does
    const startIndex = i0 >= 0 ? i0 : 0;

    const change = Math.abs(src[i] - src[startIndex]);

    // volatility = sum(abs(src - src[1]), length)
    let volatility = 0;
    for (let j = startIndex + 1; j <= i; j++) {
      volatility += Math.abs(src[j] - src[j - 1]);
    }

    const er = volatility === 0 ? 0 : change / volatility;

    const sc = Math.pow(er * (fastSC - slowSC) + slowSC, 2);

    const kama = kamaPrev + sc * (src[i] - kamaPrev);
    kamaPrev = kama;
  }

  // If log mode, convert back to normal price
  if (mode === "log") {
    return Math.exp(kamaPrev);
  }

  return kamaPrev;
}




function std(values: number[], length: number): number | null {
  if (values.length < length) return null;
  const slice = values.slice(-length);
  const m = slice.reduce((a, b) => a + b, 0) / length;
  const v = slice.reduce((a, b) => a + (b - m) * (b - m), 0) / length;
  return Math.sqrt(v);
}

// simple linear regression "value at last point" like TradingView linreg()
function linregLast(values: number[], length: number): number | null {
  if (values.length < length) return null;
  const slice = values.slice(-length);
  const n = length;
  let sumX = 0, sumY = 0, sumXY = 0, sumXX = 0;

  for (let i = 0; i < n; i++) {
    const x = i;              // 0 .. n-1
    const y = slice[i];
    sumX += x;
    sumY += y;
    sumXY += x * y;
    sumXX += x * x;
  }

  const denom = n * sumXX - sumX * sumX;
  if (denom === 0) return slice[n - 1];

  const m = (n * sumXY - sumX * sumY) / denom;         // slope
  const b = (sumY - m * sumX) / n;                     // intercept

  const xLast = n - 1;
  return m * xLast + b;  // regression value at last bar
}

export interface SqzComponents {
  sqzHist: number[];  // histogram values
  upperBB: number[];
  lowerBB: number[];
  upperKC: number[];
  lowerKC: number[];
  sqzOn: boolean[];
  sqzOff: boolean[];
}
function ema(prevEma: number | null, value: number, length: number): number {
  const k = 2 / (length + 1);
  if (prevEma == null) return value;
  return prevEma + k * (value - prevEma);
}
export function computeSqueeze(
  candles: OHLC[],
  length: number = 20,
  bbMult: number = 2.0,
  kcMult: number = 1.5,
  useTrueRange: boolean = true
): SqzComponents {
  const src: number[] = [];
  const closes: number[] = [];
  const highs: number[] = [];
  const lows: number[] = [];

  const sqzHist: number[] = [];
  const upperBB: number[] = [];
  const lowerBB: number[] = [];
  const upperKC: number[] = [];
  const lowerKC: number[] = [];
  const sqzOn: boolean[] = [];
  const sqzOff: boolean[] = [];

  let rangeEma: number | null = null;
  let prevLinreg: number | null = null;

  for (let i = 0; i < candles.length; i++) {
    const c = candles[i];
    const close = c.c;
    src.push(close);          // or use (high+low+close)/3
    closes.push(close);
    highs.push(c.h);
    lows.push(c.l);

    // ---- BB ----
    const basis = calculateSMA(src, length);
    const dev = std(src, length);

    let uBB: number | null = null;
    let lBB: number | null = null;

    if (basis != null && dev != null) {
      uBB = basis + bbMult * dev;
      lBB = basis - bbMult * dev;
    }

    upperBB.push(uBB ?? NaN);
    lowerBB.push(lBB ?? NaN);

    // ---- KC ----
    let range: number | null = null;
    if (useTrueRange && i > 0) {
      const prevClose = closes[i - 1];
      const tr1 = highs[i] - lows[i];
      const tr2 = Math.abs(highs[i] - prevClose);
      const tr3 = Math.abs(lows[i] - prevClose);
      range = Math.max(tr1, tr2, tr3);
    } else {
      range = highs[i] - lows[i];
    }

    rangeEma = ema(rangeEma, range, length);

    const uKC = basis != null && rangeEma != null ? basis + kcMult * rangeEma : NaN;
    const lKC = basis != null && rangeEma != null ? basis - kcMult * rangeEma : NaN;

    upperKC.push(uKC);
    lowerKC.push(lKC);

    // ---- squeeze state ----
    const on = uBB != null && lBB != null && !Number.isNaN(uKC) && !Number.isNaN(lKC)
      ? lBB > lKC && uBB < uKC
      : false;

    const off = uBB != null && lBB != null && !Number.isNaN(uKC) && !Number.isNaN(lKC)
      ? lBB < lKC && uBB > uKC
      : false;

    sqzOn.push(on);
    sqzOff.push(off);

    // ---- sqzHist (momentum) ----
    const lrNow = linregLast(src, length);
    let hist = NaN;
    if (lrNow != null && prevLinreg != null) {
      hist = lrNow - prevLinreg;
    }
    sqzHist.push(hist);
    prevLinreg = lrNow ?? prevLinreg;
  }

  return { sqzHist, upperBB, lowerBB, upperKC, lowerKC, sqzOn, sqzOff };
}



// -----------


export interface KAMAState {
  buffer: Float64Array;
  idx: number;
  count: number;
  kama: number;
  volatility: number;
  fastSC: number;
  slowSC: number;
  length: number;
  mode: "raw" | "log" | "custom";
}

export interface KAMAOptions {
  length: number;
  fastLength: number;
  slowLength: number;
  mode?: "raw" | "log";
}

export function createKAMAState(options: KAMAOptions): KAMAState {
  const { length, fastLength, slowLength, mode = "raw" } = options;

  return {
    buffer: new Float64Array(length + 1),
    idx: 0,
    count: 0,
    kama: NaN,
    volatility: 0,
    fastSC: 2 / (fastLength + 1),
    slowSC: 2 / (slowLength + 1),
    length,
    mode
  };
}

export function updateKAMAValue(
  state: KAMAState | undefined,
  price: number,
  options: KAMAOptions
): { state: KAMAState; value: number | null } {
  // 1. create state if missing
  if (!state) {
    state = createKAMAState(options);
  }

  const { length, mode, fastSC, slowSC } = state;

  const src = mode === "log" ? Math.log(price) : price;

  const buf = state.buffer;
  const idx = state.idx;
  const prevIdx = (idx - 1 + buf.length) % buf.length;

  buf[idx] = src;

  let vol = state.volatility;

  // Add new absolute diff
  if (state.count > 0) {
    vol += Math.abs(src - buf[prevIdx]);
  }

  // Remove old diff
  if (state.count >= length) {
    const dropIdx = (idx - length + buf.length) % buf.length;
    const prevDropIdx = (dropIdx - 1 + buf.length) % buf.length;
    vol -= Math.abs(buf[dropIdx] - buf[prevDropIdx]);
  }

  state.volatility = vol;
  state.count++;
  state.idx = (idx + 1) % buf.length;

  // Not enough history yet
  if (state.count <= length) {
    state.kama = src;
    return { state, value: null };
  }

  // CHANGE = |src[i] - src[i - length]|
  const startIdx = (idx - length + buf.length) % buf.length;
  const change = Math.abs(src - buf[startIdx]);

  const er = vol === 0 ? 0 : change / vol;
  const sc = Math.pow(er * (fastSC - slowSC) + slowSC, 2);

  const kama = state.kama + sc * (src - state.kama);
  state.kama = kama;

  const out = mode === "log" ? Math.exp(kama) : kama;

  return { state, value: out };
}


export function computeKAMA_TV(
  { closes, length, fastLength, slowLength }:
    { closes: number[], length: number, fastLength: number, slowLength: number }
): number | null {

  if (closes.length < length + 1) return null;

  const fastSC = 2 / (fastLength + 1);
  const slowSC = 2 / (slowLength + 1);

  let kama = closes[length]; // TV seed

  for (let i = length + 1; i < closes.length; i++) {

    const change = Math.abs(closes[i] - closes[i - length]);

    let volatility = 0;
    for (let j = i - length + 1; j <= i; j++) {
      volatility += Math.abs(closes[j] - closes[j - 1]);
    }

    const er = volatility === 0 ? 0 : change / volatility;

    const sc = Math.pow(er * (fastSC - slowSC) + slowSC, 2);

    kama = kama + sc * (closes[i] - kama);
  }

  return kama;
}


export interface KamaParams {
  closes: number[];
  length: number;   // cS or cL
  fast: number;     // fast alpha input
  slow: number;     // slow alpha input
  useLog?: boolean; // log mode (same as Pine)
}

export function computeKAMALast({
  closes,
  length,
  fast,
  slow,
  useLog = false
}: KamaParams): number {
  const n = closes.length;
  if (n === 0) return NaN;

  const src = useLog ? closes.map(c => Math.log(c)) : closes;

  const fastSC = 2 / (fast + 1);
  const slowSC = 2 / (slow + 1);

  let kamaPrev = src[0]; // initial value

  for (let i = 1; i < n; i++) {
    const change =
      i - length >= 0
        ? Math.abs(src[i] - src[i - length])
        : Math.abs(src[i] - src[0]);

    let volatility = 0;
    const start = Math.max(1, i - length + 1);
    for (let j = start; j <= i; j++) {
      volatility += Math.abs(src[j] - src[j - 1]);
    }

    const er = volatility !== 0 ? change / volatility : 0;
    const sc = Math.pow(er * (fastSC - slowSC) + slowSC, 2);

    kamaPrev = kamaPrev + sc * (src[i] - kamaPrev);
  }

  return useLog ? Math.exp(kamaPrev) : kamaPrev;
}


export interface DualKamaParams {
  closes: number[];
  cS: number;      // Length 1
  cL: number;      // Length 2
  fastS: number;   // Fast Alpha 1
  slowS: number;   // Slow Alpha 1
  fastL: number;   // Fast Alpha 2
  slowL: number;   // Slow Alpha 2
  sameAlpha?: boolean; // If true → fastS/slowS also used for KAMA2
  useLog?: boolean;
}

export interface DualKamaResult {
  kamaS: number;
  kamaL: number;
}

export function computeDualKAMA({
  closes,
  cS,
  cL,
  fastS,
  slowS,
  fastL,
  slowL,
  sameAlpha = false,
  useLog = false
}: DualKamaParams): DualKamaResult {
  const n = closes.length;
  if (n === 0) return { kamaS: NaN, kamaL: NaN };

  const src = useLog ? closes.map(c => Math.log(c)) : closes;

  // Selected parameters for KAMA 2
  const fastLFinal = sameAlpha ? fastS : fastL;
  const slowLFinal = sameAlpha ? slowS : slowL;

  // precompute smooth constants
  const fastSCS = 2 / (fastS + 1);
  const slowSCS = 2 / (slowS + 1);
  const fastSCL = 2 / (fastLFinal + 1);
  const slowSCL = 2 / (slowLFinal + 1);

  let kama1 = src[0];
  let kama2 = src[0];

  for (let i = 1; i < n; i++) {
    // ===== Shared data =====
    // Change for each KAMA
    const change1 =
      i - cS >= 0 ? Math.abs(src[i] - src[i - cS]) : Math.abs(src[i] - src[0]);

    const change2 =
      i - cL >= 0 ? Math.abs(src[i] - src[i - cL]) : Math.abs(src[i] - src[0]);

    // Volatility (sum abs diff)
    let vol1 = 0;
    let vol2 = 0;

    // we only loop the necessary window sizes
    const start1 = Math.max(1, i - cS + 1);
    for (let j = start1; j <= i; j++) {
      vol1 += Math.abs(src[j] - src[j - 1]);
    }

    const start2 = Math.max(1, i - cL + 1);
    for (let j = start2; j <= i; j++) {
      vol2 += Math.abs(src[j] - src[j - 1]);
    }

    // ER
    const er1 = vol1 !== 0 ? change1 / vol1 : 0;
    const er2 = vol2 !== 0 ? change2 / vol2 : 0;

    // Smoothing constant
    const scS = Math.pow(er1 * (fastSCS - slowSCS) + slowSCS, 2);
    const scL = Math.pow(er2 * (fastSCL - slowSCL) + slowSCL, 2);

    // KAMA updates
    kama1 = kama1 + scS * (src[i] - kama1);
    kama2 = kama2 + scL * (src[i] - kama2);
  }

  return {
    kamaS: useLog ? Math.exp(kama1) : kama1,
    kamaL: useLog ? Math.exp(kama2) : kama2
  };
}

export function createDualKAMAState({
  cS, cL,
  fastS, slowS,
  fastL, slowL,
  sameAlpha = false,
  useLog = false
}): DualKAMAState {

  const fastSC_S = 2 / (fastS + 1);
  const slowSC_S = 2 / (slowS + 1);

  const fastLFinal = sameAlpha ? fastS : fastL;
  const slowLFinal = sameAlpha ? slowS : slowL;

  const fastSC_L = 2 / (fastLFinal + 1);
  const slowSC_L = 2 / (slowLFinal + 1);

  const createK = (c: number, fastSC: number, slowSC: number): SingleKAMAState => ({
    c,
    fSC: fastSC,
    sSC: slowSC,
    lK: undefined,
    prices: []
  });

  return {
    s: createK(cS, fastSC_S, slowSC_S),
    l: createK(cL, fastSC_L, slowSC_L),
    log: useLog
  };
}
function updateSingleKAMA(state: SingleKAMAState, price: number, useLog: boolean) {
  const src = useLog ? Math.log(price) : price;

  state.prices.push(src);
  if (state.prices.length > state.c + 1) state.prices.shift();

  // first tick → initialize
  if (state.lK === undefined) {
    state.lK = src;
    return useLog ? Math.exp(src) : src;
  }

  const arr = state.prices;
  const len = arr.length;

  const change = Math.abs(arr[len - 1] - arr[Math.max(0, len - 1 - state.c)]);

  let vol = 0;
  for (let i = 1; i < len; i++) vol += Math.abs(arr[i] - arr[i - 1]);

  const er = vol !== 0 ? change / vol : 0;
  const sc = Math.pow(er * (state.fSC - state.sSC) + state.sSC, 2);

  state.lK = state.lK + sc * (src - state.lK);

  return useLog ? Math.exp(state.lK) : state.lK;
}
export function nextDualKAMA(key: string, price: number) {
  const state = KAMA_STORE.get(key);
  if (!state) throw new Error(`KAMA state not found: ${key}`);

  return {
    KamaS: updateSingleKAMA(state.s, price, state.log),
    KamaL: updateSingleKAMA(state.l, price, state.log)
  };
}
