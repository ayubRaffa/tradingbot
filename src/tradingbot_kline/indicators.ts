/**
 * Technical indicators for breakout detection
 */


import { BollingerBand, CoinMapData, OHLCVT } from './types';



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
export function calculateSMMA(prices: OHLCVT[], period: number): number | null {
  if (prices.length < period) {
    // Not enough data to compute initial SMMA
    return null;
  }

  // Step 1: Calculate initial SMMA (as SMA of the first N prices)
  const initialSMMA = prices.slice(0, period).reduce((sum, p) => sum + p.c, 0) / period;

  // Step 2: Loop from period to end to update SMMA step-by-step
  let smma = initialSMMA;

  for (let i = period; i < prices.length; i++) {
    smma = (smma * (period - 1) + prices[i].c) / period;
  }

  // Final smma is the value for the last candle
  return smma;
}
export function calculateSMMA2(prices: OHLCVT[], period: number): number | null {
  if (prices.length === 0) return null;

  let smma: number | null = null;

  for (let i = 0; i < prices.length; i++) {
    const close = prices[i].c;

    if (i === 0) {
      // TradingView seeds SMMA with the first close, not an SMA
      smma = close;
    } else {
      smma = ((smma! * (period - 1)) + close) / period;
    }
  }

  return smma;
}


/**
 * Calculates Simple Moving Average (SMA)
 */
export function calculateSMA(prices: OHLCVT[], period: number): number {
  if (prices.length < period) return 0;

  const sum = prices.slice(-period).reduce((total, kline) => total + kline.c, 0);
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
type OHLC = { o: number; h: number; l: number; c: number };

export function calculateEMA_TV(prices: number[], length: number): number {
  if (prices.length < length) throw new Error("Not enough data");

  const k = 2 / (length + 1);
  // seed EMA with SMA of first 'length' prices
  let ema = prices.slice(0, length).reduce((a, b) => a + b, 0) / length;

  // continue from the next price
  for (let i = length; i < prices.length; i++) {
    ema = prices[i] * k + ema * (1 - k);
  }

  return ema; // EMA value of the last candle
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

export function getSMMA2(ohlc: OHLCVT[], length: number, prevSMMA?: number): number | null {
  const prices = ohlc.map(e => e.c);
  if (prices.length < length) return null;

  // update mode
  if (prevSMMA !== undefined) {
    const last = prices[prices.length - 1];
    return ((prevSMMA * (length - 1)) + last) / length;
  }

  // warm-up mode
  let smma = prices[0];
  for (let i = 1; i < prices.length; i++) {
    smma = ((smma * (length - 1)) + prices[i]) / length;
  }

  return smma;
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




export function calculateSupertrend(
  data: OHLCVT[],
  atr: number,
  prevATR: number | undefined,
  period: 14,
  multiplier: number = 2
): { supertrend: number; trend: "bullish" | "bearish" } | null {
  if (data.length < period + 1) {
    console.error("Not enough data to calculate Supertrend");
    return null;
  }

  // const atr = calculateATR_Wilders(data, period);
  if (atr == null) return null;

  // --- Step 1: Calculate Basic Upper and Lower Bands for the last candle ---
  const last = data[data.length - 1];
  const hl2 = (last.h + last.l) / 2;

  const upperBasic = hl2 + multiplier * atr;
  const lowerBasic = hl2 - multiplier * atr;

  // --- Step 2: Determine previous candle’s Supertrend & trend ---
  // We recompute a small lookback to know the previous state
  let prevSupertrend = lowerBasic;
  let prevTrend: "bullish" | "bearish" = "bullish";

  // Quick approximate: compute one step earlier for context
  if (data.length >= period + 2) {
    // prevATR = prevATR ?? calculateATR_Wilders(data.slice(0, -1), period);
    const prev = data[data.length - 2];
    const prevHl2 = (prev.h + prev.l) / 2;
    const prevUpper = prevHl2 + multiplier * (prevATR ?? atr);
    const prevLower = prevHl2 - multiplier * (prevATR ?? atr);

    prevTrend =
      prev.c > prevUpper ? "bullish" : prev.c < prevLower ? "bearish" : prevTrend;
    prevSupertrend = prevTrend === "bullish" ? prevLower : prevUpper;
  }

  // --- Step 3: Update trend for the latest candle ---
  let trend: "bullish" | "bearish" = prevTrend;
  let finalUpper = upperBasic;
  let finalLower = lowerBasic;

  if (finalUpper < prevSupertrend && prevTrend === "bullish") {
    finalUpper = prevSupertrend;
  }
  if (finalLower > prevSupertrend && prevTrend === "bearish") {
    finalLower = prevSupertrend;
  }

  if (last.c > finalUpper) {
    trend = "bullish";
  } else if (last.c < finalLower) {
    trend = "bearish";
  }

  const supertrend = trend === "bullish" ? finalLower : finalUpper;

  return { supertrend, trend };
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


export function isSpikeSurge(s: number[], type: "volume" | "atr"): boolean {
  const recents = s.slice(0, -5); // exclude last 3
  const highest = recents.sort((a, b) => b - a)[0]
  const current = s[s.length - 1];
  const threshold = type === "atr" ? 5 : 10
  return current / highest >= threshold;
}



/** Find local peaks and troughs */
function findExtrema(data: number[], lookBack = 5) {
  const peaks: number[] = []
  const troughs: number[] = []
  for (let i = lookBack; i < data.length - lookBack; i++) {
    const slice = data.slice(i - lookBack, i + lookBack + 1)
    const max = Math.max(...slice)
    const min = Math.min(...slice)
    if (data[i] === max) peaks.push(i)
    if (data[i] === min) troughs.push(i)
  }
  return { peaks, troughs }
}

export interface Divergence {
  type: "bullish" | "bearish"
  pricePrevIdx: number
  priceCurIdx: number
  indPrevIdx: number
  indCurIdx: number
}
export function detectBullishDivergences(
  candles: OHLCVT[],
  indicator: number[],
  lookBack = 5,
  minDiffPct = 0.003
): Divergence[] {
  const prices = candles.map(c => c.c)
  const { troughs: priceTroughs } = findExtrema(prices, lookBack)
  // const { troughs: indTroughs } = findExtrema(indicator, lookBack)
  const divs: Divergence[] = []

  for (let i = 0; i < priceTroughs.length - 1; i++) {
    const prev = priceTroughs[i]
    const cur = priceTroughs[i + 1]
    const priceLowerLow = prices[cur] < prices[prev]
    const indHigherLow = indicator[cur] > indicator[prev]
    const strongMove = (prices[prev] - prices[cur]) / prices[prev] >= minDiffPct

    if (priceLowerLow && indHigherLow && strongMove) {
      divs.push({
        type: "bullish",
        pricePrevIdx: prev,
        priceCurIdx: cur,
        indPrevIdx: prev,
        indCurIdx: cur
      })
    }
  }

  return divs
}

export function directionalAgreement(btc: OHLCVT[] | CoinMapData["heiken"][], coin: OHLCVT[] | CoinMapData["heiken"][], returnCount: number, length: number) {
  const results: number[] = []
  let delayedCoin = [...coin].slice(-length)
  const Btc = [...btc].slice(-length)
  for (let j = 1; j <= returnCount; j++) {
    delayedCoin = delayedCoin.slice(1)
    let same = 0;
    const total = Math.min(Btc.length, delayedCoin.length);
    for (let i = 0; i < total; i++) {
      const dirBTC = Btc[i].c > Btc[i].o ? 1 : Btc[i].c < Btc[i].o ? -1 : 0;
      const dirCoin = delayedCoin[i].c > delayedCoin[i].o ? 1 : delayedCoin[i].c < delayedCoin[i].o ? -1 : 0;
      if (dirBTC === dirCoin) same++;
    }
    results.push(+(same / total).toFixed(2)); // percentage of same-direction moves
  }
  return results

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

// externalER is a function the user provides:
// externalER(closes: number[], length: number) => number

// export function computeKAMA({
//   ohlc,
//   fastLength = 2,
//   slowLength = 30,
//   highPassPeriod = 0,
// }: {
//   ohlc: OHLCVT[];
//   fastLength?: number;
//   slowLength?: number;
//   highPassPeriod?: number;
// }): number | null {

//   const closes = ohlc.map(c => c.c);
//   const len = closes.length;
//   if (len < Math.max(fastLength, slowLength) + 2) return null;

//   // TradingView smoothing constants
//   const fastSC = 2 / (fastLength + 1);
//   const slowSC = 2 / (slowLength + 1);

//   // Apply optional high-pass filter (TradingView style)
//   let hpCloses = closes;
//   if (highPassPeriod > 0) {
//     hpCloses = highPassFilter(closes, highPassPeriod);
//   }

//   // Efficiency Ratio from user-defined function
//   const er = calculateEfficiencyRatio(hpCloses, slowLength);

//   // TradingView smoothing constant
//   const sc = Math.pow(er * (fastSC - slowSC) + slowSC, 2);

//   // Now compute actual KAMA series iteratively
//   let kama = hpCloses[0];
//   for (let i = 1; i < hpCloses.length; i++) {
//     kama = kama + sc * (hpCloses[i] - kama);
//   }

//   return +(kama).toFixed(10);
// }

// // --- High-pass filter similar to TradingView’s method ---
// function highPassFilter(values: number[], period: number): number[] {
//   if (period < 1) return values.slice();
//   const alpha = (Math.cos(2 * Math.PI / period) + Math.sin(2 * Math.PI / period) - 1) /
//     Math.cos(2 * Math.PI / period);
//   const out = [];
//   out[0] = values[0];
//   for (let i = 1; i < values.length; i++) {
//     out[i] = alpha * (out[i - 1] + values[i] - values[i - 1]);
//   }
//   return out;
// }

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

export function computeFDI(ohlc: OHLCVT[], length: number = 100): number | null {
  const closes = ohlc.map(i => i.c);
  const len = closes.length;

  if (len < length + 1) return null;

  const start = len - length;

  // Straight-line price distance (S)
  const S = Math.abs(closes[len - 1] - closes[start]);
  if (S === 0) return 2.0; // perfectly flat → max fractal dimension

  // Total path length (L)
  let L = 0;
  for (let i = start + 1; i < len; i++) {
    L += Math.abs(closes[i] - closes[i - 1]);
  }

  const n = length;

  // FDI formula
  const FDI = 1 + (Math.log(L) + Math.log(n) - Math.log(S)) / Math.log(2 * n);

  return FDI;
}



// TypeScript: compute only the last KAMA value (TradingView-style, simplified ER)
// - Ignores the dominant-cycle spectral code you posted (per your request).
// - Parameters:
//    * ohlc: OHLC array {open, high, low, close}[]
//    * length: KAMA seeding length (SMA seed) and ER lookback
//    * fastLength: fast EMA length used inside KAMA
//    * slowLength: slow EMA length used inside KAMA
//    * highPassPeriod: optional high-pass period (0 = no HP filter)
// - Returns: last KAMA value or null if insufficient data.


export function computeKama({
  ohlc,
  length = 14,
  fastLength = 2,
  slowLength = 30,
  highPassPeriod = 0
}: {
  ohlc: OHLCVT[];
  length?: number;
  fastLength?: number;
  slowLength?: number;
  highPassPeriod?: number;
}): number | null {
  if (!Array.isArray(ohlc) || ohlc.length === 0) return null;

  const closes = ohlc.map((c) => c.c);
  const n = closes.length;

  // Need at least `length` bars to seed SMA
  if (n < length) return null;

  // High-pass filter (IIR used commonly in Pine scripts)
  function highPassFilter(values: number[], period: number): number[] {
    if (period <= 0 || values.length === 0) return values.slice();
    const w = (2 * Math.PI) / period;
    const cosw = Math.cos(w);
    const sinw = Math.sin(w);
    // alpha formula commonly used in Pine high-pass implementations
    const alpha = (cosw + sinw - 1) / cosw;
    const out = new Array(values.length);
    out[0] = values[0];
    for (let i = 1; i < values.length; i++) {
      out[i] = alpha * (out[i - 1] + values[i] - values[i - 1]);
    }
    return out;
  }

  const hpCloses = highPassPeriod > 0 ? highPassFilter(closes, highPassPeriod) : closes.slice();

  // Seed KAMA with SMA of first `length` hpCloses
  let sum = 0;
  for (let i = 0; i < length; i++) sum += hpCloses[i];
  let prevKama = sum / length;

  // Precompute fast/slow smoothing constants
  const fastest = 2 / (fastLength + 1);
  const slowest = 2 / (slowLength + 1);

  // Iterate from seed index to end recalculating ER and SC per bar
  // start at index = length (next bar after seed)
  for (let i = length; i < n; i++) {
    // ER lookback length: use `length` (same as KAMA seed) but ensure we have enough bars
    const erLen = Math.min(length, i); // i is at least length, so erLen >= length, safe
    const startIdx = i - erLen;
    // Compute numerator = abs(price[i] - price[i - erLen])
    const change = Math.abs(hpCloses[i] - hpCloses[startIdx]);
    // Compute denominator = sum of abs diff over window (i - erLen + 1 .. i)
    let volatility = 0;
    for (let k = startIdx + 1; k <= i; k++) {
      volatility += Math.abs(hpCloses[k] - hpCloses[k - 1]);
    }
    const er = volatility === 0 ? 0 : change / volatility; // ER in [0,1]
    const sc = Math.pow(er * (fastest - slowest) + slowest, 2);

    // KAMA update using hpCloses value
    prevKama = prevKama + sc * (hpCloses[i] - prevKama);
  }

  return prevKama;
}

export function kamaWithHighPassC(
  closes: number[],
  fastLength: number,
  slowLength: number,
  hpLength: number,
  length: number
): number | null {
  if (closes.length < hpLength + length) return null;

  const hp = new Array(closes.length).fill(0);
  const sma = (arr: number[], start: number, period: number) => {
    let s = 0;
    for (let i = start - period + 1; i <= start; i++) s += arr[i];
    return s / period;
  };

  for (let i = hpLength - 1; i < closes.length; i++) {
    hp[i] = closes[i] - sma(closes, i, hpLength);
  }

  return computeKamaFromSeries(hp, closes, fastLength, slowLength, length);
}
export function kamaWithHighPassA(
  closes: number[],
  fastLength: number,
  slowLength: number,
  hpLength: number,
  length: number
): number | null {
  if (closes.length < Math.max(length + 2, hpLength + 2)) return null;

  const hp: number[] = new Array(closes.length).fill(0);

  const alpha = (Math.cos(2 * Math.PI / hpLength) + Math.sin(2 * Math.PI / hpLength) - 1) / Math.cos(2 * Math.PI / hpLength);

  for (let i = 2; i < closes.length; i++) {
    const v = closes[i];
    const v1 = closes[i - 1];
    const v2 = closes[i - 2];

    hp[i] =
      (1 - alpha / 2) ** 2 * (v - 2 * v1 + v2) +
      2 * (1 - alpha) * hp[i - 1] -
      (1 - alpha) ** 2 * hp[i - 2];
  }

  return computeKamaFromSeries(hp, closes, fastLength, slowLength, length);
}

export function kamaWithHighPassB(
  closes: number[],
  fastLength: number,
  slowLength: number,
  hpLength: number,
  length: number
): number | null {
  if (closes.length < length + 1) return null;

  const hp = new Array(closes.length).fill(0);
  const alpha = 2 / (hpLength + 1);

  for (let i = 1; i < closes.length; i++) {
    hp[i] = alpha * (hp[i - 1] + closes[i] - closes[i - 1]);
  }

  return computeKamaFromSeries(hp, closes, fastLength, slowLength, length);
}

//todo median as source
function computeKamaFromSeries(
  hp: number[],
  closes: number[],
  fastLength: number,
  slowLength: number,
  length: number
): number | null {
  const n = closes.length;
  const kama = new Array(n).fill(0);

  // Efficiency Ratio (ER)
  const calcER = (i: number) => {
    if (i < length) return 0;

    const change = Math.abs(hp[i] - hp[i - length]);
    let volatility = 0;
    for (let x = i - length + 1; x <= i; x++) {
      volatility += Math.abs(hp[x] - hp[x - 1]);
    }

    return volatility === 0 ? 0 : change / volatility;
  };

  const fastSC = 2 / (fastLength + 1);
  const slowSC = 2 / (slowLength + 1);

  kama[length] = closes[length];

  for (let i = length + 1; i < n; i++) {
    const er = calcER(i);
    const sc = Math.pow(er * (fastSC - slowSC) + slowSC, 2);

    kama[i] = kama[i - 1] + sc * (closes[i] - kama[i - 1]);
  }

  return kama[n - 1];
}


export function computeKAMA(
  closes: number[],
  length: number,
  fastLength: number,
  slowLength: number
): number | null {
  const n = closes.length;
  if (n < length) return null;

  const kama = new Array(n).fill(0);

  const fastSC = 2 / (fastLength + 1);
  const slowSC = 2 / (slowLength + 1);

  // initialize first KAMA with the first close after length
  kama[length - 1] = closes[length - 1];

  for (let i = length; i < n; i++) {
    // Efficiency Ratio
    const change = Math.abs(closes[i] - closes[i - length]);
    let volatility = 0;
    for (let j = i - length + 1; j <= i; j++) {
      volatility += Math.abs(closes[j] - closes[j - 1]);
    }
    const er = volatility === 0 ? 0 : change / volatility;

    const sc = Math.pow(er * (fastSC - slowSC) + slowSC, 2);

    // KAMA update
    kama[i] = kama[i - 1] + sc * (closes[i] - kama[i - 1]);
  }

  return kama[n - 1];
}






interface FDIConfig {
  period?: number;
  smoothing?: number;
}

interface FDIResult {
  fdi: number;
  signal: number;
}

/**
 * Calculate Fractal Dimension Index (FDI) for the last price only
 */
export function calculateFDI(
  prices: number[],
  config: FDIConfig = {}
): FDIResult {
  const {
    period = 20,
    smoothing = 3
  } = config;

  if (prices.length < period + smoothing) {
    throw new Error(`Insufficient data. Need at least ${period + smoothing} price points`);
  }

  //  Calculate fractal dimension for the last window
  const lastFractalDimension = calculateHiguchiFractalDimensionLast(prices, period);

  // For smoothing, we need some historical FD values
  const recentFDs = calculateRecentFractalDimensions(prices, period, smoothing);

  // Add the latest fractal dimension to the historical values for smoothing
  const allFDs = [...recentFDs, lastFractalDimension];

  // Smooth using EMA (only need the last value)
  const smoothedFD = calculateEMALast(allFDs, smoothing);
  const signalLine = calculateEMALast([...allFDs.slice(0, -1), smoothedFD], smoothing);

  return {
    fdi: smoothedFD,
    signal: signalLine
  };
}

/**
 * Calculate Higuchi's Fractal Dimension for the last price window only
 */
function calculateHiguchiFractalDimensionLast(prices: number[], period: number): number {
  const window = prices.slice(-period); // Get only the last 'period' prices

  const kMax = Math.floor(period / 4); // Maximum lag
  let L: number[] = [];

  // Calculate curve length for different k values
  for (let k = 1; k <= kMax; k++) {
    let Lk = 0;

    for (let m = 0; m < k; m++) {
      let sum = 0;
      const N = Math.floor((period - m - 1) / k);

      for (let j = 1; j < N; j++) {
        sum += Math.abs(window[m + j * k] - window[m + (j - 1) * k]);
      }

      Lk += (sum * (period - 1)) / (N * k * k);
    }

    L.push(Lk / k);
  }

  // Calculate fractal dimension using linear regression for the last window only
  const logK: number[] = [];
  const logL: number[] = [];

  for (let k = 1; k <= kMax; k++) {
    logK.push(Math.log(1 / k));
    logL.push(Math.log(L[k - 1]));
  }

  return Math.abs(calculateSlope(logK, logL));
}

/**
 * Calculate recent fractal dimensions for smoothing (only needed values)
 */
function calculateRecentFractalDimensions(prices: number[], period: number, smoothing: number): number[] {
  const fds: number[] = [];
  const neededPoints = smoothing * 2; // We need enough points for EMA calculation

  // Calculate FD for the last few windows only
  for (let i = prices.length - neededPoints; i < prices.length; i++) {
    if (i >= period - 1) {
      const window = prices.slice(i - period + 1, i + 1);
      fds.push(calculateHiguchiFractalDimensionForWindow(window));
    }
  }

  return fds;
}

/**
 * Calculate Higuchi's Fractal Dimension for a specific window
 */
function calculateHiguchiFractalDimensionForWindow(window: number[]): number {
  const period = window.length;
  const kMax = Math.floor(period / 4);
  let L: number[] = [];

  for (let k = 1; k <= kMax; k++) {
    let Lk = 0;

    for (let m = 0; m < k; m++) {
      let sum = 0;
      const N = Math.floor((period - m - 1) / k);

      for (let j = 1; j < N; j++) {
        sum += Math.abs(window[m + j * k] - window[m + (j - 1) * k]);
      }

      Lk += (sum * (period - 1)) / (N * k * k);
    }

    L.push(Lk / k);
  }

  const logK: number[] = [];
  const logL: number[] = [];

  for (let k = 1; k <= kMax; k++) {
    logK.push(Math.log(1 / k));
    logL.push(Math.log(L[k - 1]));
  }

  return Math.abs(calculateSlope(logK, logL));
}

/**
 * Calculate only the last EMA value
 */
function calculateEMALast(values: number[], period: number): number {
  if (values.length < period) {
    return values[values.length - 1]; // Not enough data for proper EMA
  }

  const multiplier = 2 / (period + 1);

  // Start with SMA of first 'period' values
  let ema = values.slice(0, period).reduce((sum, val) => sum + val, 0) / period;

  // Calculate EMA for remaining values (only care about the last result)
  for (let i = period; i < values.length; i++) {
    ema = (values[i] - ema) * multiplier + ema;
  }

  return ema;
}

/**
 * Calculate slope using linear regression (unchanged)
 */
function calculateSlope(x: number[], y: number[]): number {
  const n = x.length;
  let sumX = 0, sumY = 0, sumXY = 0, sumX2 = 0;

  for (let i = 0; i < n; i++) {
    sumX += x[i];
    sumY += y[i];
    sumXY += x[i] * y[i];
    sumX2 += x[i] * x[i];
  }

  return (n * sumXY - sumX * sumY) / (n * sumX2 - sumX * sumX);
}



// --------------

interface KAMAConfig {
  length?: number;
  fastLength?: number;
  slowLength?: number;
  hpPeriod?: number;
}

interface KAMAState {
  hp: [number, number];
  filt: [number, number];
  kama: number;
  corr: number[];
  cosinePart: number[];
  sinePart: number[];
  sqSum: number[];
  r1: number[];
  r2: number[];
  pwr: number[];
  prices: number[];
}

interface KAMAResult {
  kama: number;
  dominantCycle: number;
  newState: KAMAState;
}

// Initialize KAMA state
function initializeKAMAState(config: KAMAConfig = {}): KAMAState {
  const length = config.length || 14;

  return {
    hp: [0, 0],
    filt: [0, 0],
    kama: 0,
    corr: new Array(length).fill(0),
    cosinePart: new Array(length).fill(0),
    sinePart: new Array(length).fill(0),
    sqSum: new Array(length).fill(0),
    r1: new Array(length).fill(0),
    r2: new Array(length).fill(0),
    pwr: new Array(length).fill(0),
    prices: []
  };
}

// Calculate dominant cycle using Ehlers' method
function calculateDominantCycle(
  prices: number[],
  state: KAMAState,
  config: KAMAConfig
): number {
  const length = config.length || 14;
  const hpPeriod = config.hpPeriod || 48;
  const pi = 2 * Math.asin(1);

  const alpha1 = (Math.cos(0.707 * 2 * pi / hpPeriod) +
    Math.sin(0.707 * 2 * pi / hpPeriod) - 1) /
    Math.cos(0.707 * 2 * pi / hpPeriod);

  // High-pass filter
  const currentHP = (1 - alpha1 / 2) * (1 - alpha1 / 2) *
    (prices[0] - 2 * prices[1] + prices[2]) +
    2 * (1 - alpha1) * state.hp[0] -
    (1 - alpha1) * (1 - alpha1) * state.hp[1];

  // Super smoother filter
  const a1 = Math.exp(-1.414 * pi / 10);
  const b1 = 2 * a1 * Math.cos(1.414 * 180 / 10);
  const c2 = b1;
  const c3 = -a1 * a1;
  const c1 = 1 - c2 - c3;

  const currentFilt = c1 * (currentHP + state.hp[0]) / 2 +
    c2 * state.filt[0] +
    c3 * state.filt[1];

  // Pearson correlation for each lag
  const corr = [...state.corr];
  for (let lag = 0; lag < length; lag++) {
    let m = lag;
    let sx = 0, sy = 0, sxx = 0, syy = 0, sxy = 0;

    for (let count = 0; count <= m; count++) {
      const x = count === 0 ? currentFilt : (state.filt[count - 1] || 0);
      const yIndex = lag + count;
      const y = yIndex === 0 ? currentFilt : (state.filt[yIndex - 1] || 0);

      sx += x;
      sy += y;
      sxx += x * x;
      sxy += x * y;
      syy += y * y;
    }

    const denominator = (m * sxx - sx * sx) * (m * syy - sy * sy);
    if (denominator > 0) {
      corr[lag] = (m * sxy - sx * sy) / Math.sqrt(denominator);
    } else {
      corr[lag] = 0;
    }
  }

  // Calculate cosine and sine parts
  const cosinePart = [...state.cosinePart];
  const sinePart = [...state.sinePart];
  const sqSum = [...state.sqSum];

  for (let period = 8; period < length; period++) {
    cosinePart[period] = 0;
    sinePart[period] = 0;

    for (let n2 = 8; n2 < length; n2++) {
      cosinePart[period] += corr[n2] * Math.cos(360 * n2 / period * (pi / 180));
      sinePart[period] += corr[n2] * Math.sin(360 * n2 / period * (pi / 180));
    }

    sqSum[period] = cosinePart[period] * cosinePart[period] +
      sinePart[period] * sinePart[period];
  }

  // Smooth the squared sums
  const r1 = [...state.r1];
  const r2 = [...state.r2];

  for (let period = 8; period < length; period++) {
    r2[period] = r1[period];
    r1[period] = 0.2 * sqSum[period] * sqSum[period] + 0.8 * r2[period];
  }

  // Find maximum power level for normalization
  let maxPwr = 0;
  for (let period = 8; period < length; period++) {
    if (r1[period] > maxPwr) {
      maxPwr = r1[period];
    }
  }
  maxPwr *= 0.991;

  const pwr = [...state.pwr];
  for (let period = 8; period < length; period++) {
    pwr[period] = maxPwr > 0 ? r1[period] / maxPwr : 0;
  }

  // Compute dominant cycle using CG of spectrum
  let spx = 0, sp = 0;
  for (let period = 8; period < length; period++) {
    if (pwr[period] >= 0.5) {
      spx += period * pwr[period];
      sp += pwr[period];
    }
  }

  let dominantCycle = 10; // Default value
  if (sp !== 0) {
    dominantCycle = spx / sp;
  }

  // Constrain dominant cycle
  if (dominantCycle < 8) dominantCycle = 8;
  if (dominantCycle > 14) dominantCycle = 14;

  // Update state
  state.hp = [currentHP, state.hp[0]];
  state.filt = [currentFilt, state.filt[0]];
  state.corr = corr;
  state.cosinePart = cosinePart;
  state.sinePart = sinePart;
  state.sqSum = sqSum;
  state.r1 = r1;
  state.r2 = r2;
  state.pwr = pwr;

  return dominantCycle;
}

// Calculate KAMA value
function calculateKAMAValue(
  prices: number[],
  dominantCycle: number,
  previousKAMA: number,
  config: KAMAConfig
): number {
  const fastLength = config.fastLength || 2;
  const slowLength = config.slowLength || 30;

  const fastest = 2 / (fastLength + 1);
  const slowest = 2 / (slowLength + 1);

  // Efficiency ratio calculation
  const cyclePeriod = Math.floor(dominantCycle);
  const num = Math.abs(prices[0] - prices[cyclePeriod]);

  let denom = 0;
  for (let i = 0; i < cyclePeriod && i < prices.length - 1; i++) {
    denom += Math.abs(prices[i] - prices[i + 1]);
  }

  const er = denom !== 0 ? num / denom : 0;

  // Smoothing constant
  const sc = Math.pow(er * (fastest - slowest) + slowest, 2);

  // KAMA calculation
  return previousKAMA + sc * (prices[0] - previousKAMA);
}

// Main KAMA calculation function
function calculateKAMA(
  prices: number[],
  state: KAMAState,
  config: KAMAConfig = {}
): KAMAResult {
  if (prices.length < (config.length || 14) + 10) {
    throw new Error(`Insufficient data. Need at least ${(config.length || 14) + 10} price points`);
  }

  // Update prices in state
  const newState = {
    ...state,
    prices: [...prices]
  };

  // Calculate dominant cycle
  const dominantCycle = calculateDominantCycle(prices, newState, config);

  // Calculate KAMA value
  const previousKAMA = newState.kama || prices[0];
  const kama = calculateKAMAValue(prices, dominantCycle, previousKAMA, config);

  // Update KAMA in state
  newState.kama = kama;

  return {
    kama,
    dominantCycle,
    newState
  };
}

// Function to update KAMA with new price (for streaming data)
function updateKAMA(
  newPrice: number,
  state: KAMAState,
  config: KAMAConfig = {}
): KAMAResult {
  // Add new price and maintain price history
  const newPrices = [newPrice, ...state.prices.slice(0, -1)];

  // If this is the first price, initialize the array
  if (state.prices.length === 0) {
    const length = config.length || 14;
    // For initial call, we need to create a reasonable price history
    // In practice, you'd want to accumulate enough prices first
    const initialPrices = new Array(length + 10).fill(newPrice);
    return calculateKAMA(initialPrices, state, config);
  }

  return calculateKAMA(newPrices, state, config);
}

// Utility function for one-off calculation
export function calculateKAMAOneShot(
  prices: number[],
  config: KAMAConfig = {}
): { kama: number; dominantCycle: number } {
  const initialState = initializeKAMAState(config);
  const result = calculateKAMA(prices, initialState, config);
  return {
    kama: result.kama,
    dominantCycle: result.dominantCycle
  };
}

// Example usage:
/*
// For one-off calculation
const prices = [100, 101, 102, 103, 104, 105, 106, 107, 108, 109, 110, 111, 112, 113, 114];
const result = calculateKAMAOneShot(prices, {
    length: 14,
    fastLength: 2,
    slowLength: 30,
    hpPeriod: 48
});

console.log(`KAMA: ${result.kama}`);
console.log(`Dominant Cycle: ${result.dominantCycle}`);

// For streaming data
let state = initializeKAMAState({
    length: 14,
    fastLength: 2,
    slowLength: 30,
    hpPeriod: 48
});

// Initialize with some prices first
const initialPrices = [100, 101, 102, 103, 104, 105, 106, 107, 108, 109, 110, 111, 112, 113, 114];
let initialResult = calculateKAMA(initialPrices, state, {
    length: 14,
    fastLength: 2,
    slowLength: 30,
    hpPeriod: 48
});

state = initialResult.newState;

// Update with new price
const newResult = updateKAMA(115, state, {
    length: 14,
    fastLength: 2,
    slowLength: 30,
    hpPeriod: 48
});

console.log(`Updated KAMA: ${newResult.kama}`);
console.log(`Updated Dominant Cycle: ${newResult.dominantCycle}`);
*/


//""""""""""""""""""""""""""""""""""""





export function computeModifiedKAMA(
  src: number[],         // source series, e.g., ohlc4
  length: number = 14,   // length for dominant cycle estimation
  fastLength: number = 2,
  slowLength: number = 30,
  hpPeriod: number = 48  // high-pass filter period
): number | null {
  const n = src.length;
  if (n < length + 2) return null;

  // ---- High-pass filter (similar to Pine Script) ----
  const hp: number[] = new Array(n).fill(0);
  const alpha1 = (Math.cos(0.707 * 2 * Math.PI / hpPeriod) + Math.sin(0.707 * 2 * Math.PI / hpPeriod) - 1) /
    Math.cos(0.707 * 2 * Math.PI / hpPeriod);
  for (let i = 2; i < n; i++) {
    hp[i] = (1 - alpha1 / 2) ** 2 * (src[i] - 2 * src[i - 1] + src[i - 2]) +
      2 * (1 - alpha1) * hp[i - 1] -
      (1 - alpha1) ** 2 * hp[i - 2];
  }

  // ---- Dominant cycle estimation (simplified) ----
  // In Pine Script, it's a spectral correlation. We'll approximate:
  // Use absolute correlation over the last 'length' bars to determine dominant cycle
  let dominantCycle = 0;
  let maxCorr = 0;
  for (let cycle = 8; cycle <= length; cycle++) {
    let sumCorr = 0;
    for (let i = 0; i + cycle < n; i++) {
      sumCorr += Math.abs(hp[i + cycle] - hp[i]);
    }
    if (sumCorr > maxCorr) {
      maxCorr = sumCorr;
      dominantCycle = cycle;
    }
  }
  if (dominantCycle < 8) dominantCycle = 8;
  if (dominantCycle > 14) dominantCycle = 14;

  // ---- Efficiency Ratio ----
  const lastIndex = n - 1;
  const change = Math.abs(src[lastIndex] - src[lastIndex - dominantCycle]);
  let volatility = 0;
  for (let i = lastIndex - dominantCycle + 1; i <= lastIndex; i++) {
    volatility += Math.abs(src[i] - src[i - 1]);
  }
  const er = volatility === 0 ? 0 : change / volatility;

  // ---- Smoothing constant ----
  const fastest = 2 / (fastLength + 1);
  const slowest = 2 / (slowLength + 1);
  const sc = Math.pow(er * (fastest - slowest) + slowest, 2);

  // ---- KAMA calculation ----
  let kama = src[lastIndex - 1]; // initialize with previous value
  kama = kama + sc * (src[lastIndex] - kama);

  return kama;
}





export function computeExactKAMA(
  src: number[],         // e.g., ohlc4
  length: number = 14,
  fastLength: number = 2,
  slowLength: number = 30,
  hpPeriod: number = 48
): number | null {
  const n = src.length;
  if (n < length + 2) return null;

  // ---- High-pass filter ----
  const hp: number[] = new Array(n).fill(0);
  const alpha1 = (Math.cos(0.707 * 2 * Math.PI / hpPeriod) + Math.sin(0.707 * 2 * Math.PI / hpPeriod) - 1) /
    Math.cos(0.707 * 2 * Math.PI / hpPeriod);
  for (let i = 2; i < n; i++) {
    hp[i] = (1 - alpha1 / 2) ** 2 * (src[i] - 2 * src[i - 1] + src[i - 2]) +
      2 * (1 - alpha1) * hp[i - 1] -
      (1 - alpha1) ** 2 * hp[i - 2];
  }

  // ---- Spectral correlation arrays ----
  const corr = new Array(length).fill(0);
  const cosinePart = new Array(length).fill(0);
  const sinePart = new Array(length).fill(0);
  const sqSum = new Array(length).fill(0);
  const r1 = new Array(length).fill(0);
  const r2 = new Array(length).fill(0);
  const pwr = new Array(length).fill(0);

  // Compute correlations for lags
  for (let lag = 0; lag < length; lag++) {
    let sx = 0, sy = 0, sxx = 0, syy = 0, sxy = 0;
    const m = lag;
    for (let count = 0; count <= m; count++) {
      const x = hp[count] || 0;
      const y = hp[lag + count] || 0;
      sx += x; sy += y; sxx += x * x; sxy += x * y; syy += y * y;
    }
    const denom = Math.sqrt((m * sxx - sx * sx) * (m * syy - sy * sy));
    corr[lag] = denom > 0 ? (m * sxy - sx * sy) / denom : 0;
  }

  // Compute cosine/sine parts and power spectrum
  for (let period = 8; period < length; period++) {
    for (let n2 = 8; n2 < length; n2++) {
      cosinePart[period] += (corr[n2] || 0) * Math.cos((360 * n2) / period);
      sinePart[period] += (corr[n2] || 0) * Math.sin((360 * n2) / period);
    }
    sqSum[period] = cosinePart[period] ** 2 + sinePart[period] ** 2;
  }

  // Smooth power spectrum
  let maxPwr = 0;
  for (let period = 8; period < length; period++) {
    r2[period] = r1[period];
    r1[period] = 0.2 * sqSum[period] ** 2 + 0.8 * r2[period];
    if (r1[period] > maxPwr) maxPwr = r1[period];
  }

  // Normalize and compute dominant cycle
  for (let period = 8; period < length; period++) pwr[period] = r1[period] / maxPwr;
  let spx = 0, sp = 0;
  for (let period = 8; period < length; period++) {
    if (pwr[period] >= 0.5) { spx += period * pwr[period]; sp += pwr[period]; }
  }
  let dominantCycle = sp !== 0 ? spx / sp : 8;
  if (dominantCycle < 8) dominantCycle = 8;
  if (dominantCycle > 14) dominantCycle = 14;

  // ---- Efficiency ratio ----
  const lastIndex = n - 1;
  const change = Math.abs(src[lastIndex] - src[lastIndex - Math.floor(dominantCycle)]);
  let volatility = 0;
  for (let i = lastIndex - Math.floor(dominantCycle) + 1; i <= lastIndex; i++) {
    volatility += Math.abs(src[i] - src[i - 1]);
  }
  const er = volatility === 0 ? 0 : change / volatility;

  // ---- Smoothing constant ----
  const fastest = 2 / (fastLength + 1);
  const slowest = 2 / (slowLength + 1);
  const sc = Math.pow(er * (fastest - slowest) + slowest, 2);

  // ---- KAMA calculation ----
  let kama = src[lastIndex - 1];
  kama = kama + sc * (src[lastIndex] - kama);

  return kama;
}



export function computeTradingViewKAMA(
  src: number[],       // Source series (ohlc4 or closes)
  length: number = 14,
  fastLength: number = 2,
  slowLength: number = 30,
  hpPeriod: number = 48
): number | null {
  const n = src.length;
  if (n < length + 2) return null;

  // ---- High-pass filter ----
  const hp: number[] = new Array(n).fill(0);
  const alpha1 = (Math.cos(0.707 * 2 * Math.PI / hpPeriod) + Math.sin(0.707 * 2 * Math.PI / hpPeriod) - 1) /
    Math.cos(0.707 * 2 * Math.PI / hpPeriod);
  for (let i = 2; i < n; i++) {
    hp[i] = (1 - alpha1 / 2) ** 2 * (src[i] - 2 * src[i - 1] + src[i - 2]) +
      2 * (1 - alpha1) * hp[i - 1] -
      (1 - alpha1) ** 2 * hp[i - 2];
  }

  // ---- Arrays for spectral correlation ----
  const corr = new Array(length).fill(0);
  const cosinePart = new Array(length).fill(0);
  const sinePart = new Array(length).fill(0);
  const sqSum = new Array(length).fill(0);
  const r1 = new Array(length).fill(0);
  const r2 = new Array(length).fill(0);
  const pwr = new Array(length).fill(0);

  // ---- Compute correlations ----
  for (let lag = 0; lag < length; lag++) {
    let sx = 0, sy = 0, sxx = 0, syy = 0, sxy = 0;
    const m = lag;
    for (let count = 0; count <= m; count++) {
      const x = hp[count] || 0;
      const y = hp[lag + count] || 0;
      sx += x; sy += y;
      sxx += x * x; sxy += x * y; syy += y * y;
    }
    const denom = Math.sqrt((m * sxx - sx * sx) * (m * syy - sy * sy));
    corr[lag] = denom > 0 ? (m * sxy - sx * sy) / denom : 0;
  }

  // ---- Cosine/sine parts & power spectrum ----
  for (let period = 8; period < length; period++) {
    for (let n2 = 8; n2 < length; n2++) {
      cosinePart[period] += (corr[n2] || 0) * Math.cos((360 * n2) / period);
      sinePart[period] += (corr[n2] || 0) * Math.sin((360 * n2) / period);
    }
    sqSum[period] = cosinePart[period] ** 2 + sinePart[period] ** 2;
  }

  // ---- Smooth power spectrum ----
  let maxPwr = 0;
  for (let period = 8; period < length; period++) {
    r2[period] = r1[period];
    r1[period] = 0.2 * sqSum[period] ** 2 + 0.8 * r2[period];
    if (r1[period] > maxPwr) maxPwr = r1[period];
  }

  // ---- Normalize & compute dominant cycle ----
  for (let period = 8; period < length; period++) pwr[period] = r1[period] / maxPwr;
  let spx = 0, sp = 0;
  for (let period = 8; period < length; period++) {
    if (pwr[period] >= 0.5) { spx += period * pwr[period]; sp += pwr[period]; }
  }
  let dominantCycle = sp !== 0 ? spx / sp : 8;
  if (dominantCycle < 8) dominantCycle = 8;
  if (dominantCycle > 14) dominantCycle = 14;

  // ---- Efficiency ratio ----
  const lastIndex = n - 1;
  const change = Math.abs(src[lastIndex] - src[lastIndex - Math.floor(dominantCycle)]);
  let volatility = 0;
  for (let i = lastIndex - Math.floor(dominantCycle) + 1; i <= lastIndex; i++) {
    volatility += Math.abs(src[i] - src[i - 1]);
  }
  const er = volatility === 0 ? 0 : change / volatility;

  // ---- Smoothing constant ----
  const fastest = 2 / (fastLength + 1);
  const slowest = 2 / (slowLength + 1);
  const sc = Math.pow(er * (fastest - slowest) + slowest, 2);

  // ---- KAMA calculation ----
  let kama = src[lastIndex - 1];
  kama = kama + sc * (src[lastIndex] - kama);

  return kama;
}


// -----


export function computeFullKAMA(
  src: number[],         // source series (e.g., ohlc4)
  length: number = 14,   // length for spectral correlation
  fastLength: number = 2,
  slowLength: number = 30,
  hpPeriod: number = 48
): number | null {
  const n = src.length;
  if (n < length + 2) return null;

  // ---- High-pass filter ----
  const hp: number[] = new Array(n).fill(0);
  const alpha1 = (Math.cos(0.707 * 2 * Math.PI / hpPeriod) + Math.sin(0.707 * 2 * Math.PI / hpPeriod) - 1) /
    Math.cos(0.707 * 2 * Math.PI / hpPeriod);
  for (let i = 2; i < n; i++) {
    hp[i] = (1 - alpha1 / 2) ** 2 * (src[i] - 2 * src[i - 1] + src[i - 2]) +
      2 * (1 - alpha1) * hp[i - 1] -
      (1 - alpha1) ** 2 * hp[i - 2];
  }

  // ---- Arrays for spectral correlation ----
  const corr = new Array(length).fill(0);
  const cosinePart = new Array(length).fill(0);
  const sinePart = new Array(length).fill(0);
  const sqSum = new Array(length).fill(0);
  const r1 = new Array(length).fill(0);
  const r2 = new Array(length).fill(0);
  const pwr = new Array(length).fill(0);

  const kama: number[] = new Array(n).fill(0);

  // Initialize KAMA with first available value
  kama[length] = src[length];

  // ---- Compute KAMA recursively ----
  for (let i = length + 1; i < n; i++) {

    // ---- Compute spectral correlation for dominant cycle ----
    for (let lag = 0; lag < length; lag++) {
      let sx = 0, sy = 0, sxx = 0, syy = 0, sxy = 0;
      const m = lag;
      for (let count = 0; count <= m; count++) {
        const x = hp[count] || 0;
        const y = hp[lag + count] || 0;
        sx += x; sy += y;
        sxx += x * x; sxy += x * y; syy += y * y;
      }
      const denom = Math.sqrt((m * sxx - sx * sx) * (m * syy - sy * sy));
      corr[lag] = denom > 0 ? (m * sxy - sx * sy) / denom : 0;
    }

    for (let period = 8; period < length; period++) {
      cosinePart[period] = 0;
      sinePart[period] = 0;
      for (let n2 = 8; n2 < length; n2++) {
        cosinePart[period] += (corr[n2] || 0) * Math.cos((360 * n2) / period);
        sinePart[period] += (corr[n2] || 0) * Math.sin((360 * n2) / period);
      }
      sqSum[period] = cosinePart[period] ** 2 + sinePart[period] ** 2;
    }

    let maxPwr = 0;
    for (let period = 8; period < length; period++) {
      r2[period] = r1[period];
      r1[period] = 0.2 * sqSum[period] ** 2 + 0.8 * r2[period];
      if (r1[period] > maxPwr) maxPwr = r1[period];
    }

    for (let period = 8; period < length; period++) pwr[period] = r1[period] / maxPwr;

    let spx = 0, sp = 0;
    for (let period = 8; period < length; period++) {
      if (pwr[period] >= 0.5) { spx += period * pwr[period]; sp += pwr[period]; }
    }
    let dominantCycle = sp !== 0 ? spx / sp : 8;
    if (dominantCycle < 8) dominantCycle = 8;
    if (dominantCycle > 14) dominantCycle = 14;

    // ---- Efficiency Ratio ----
    const dc = Math.floor(dominantCycle);
    const change = Math.abs(src[i] - src[i - dc]);
    let volatility = 0;
    for (let j = i - dc + 1; j <= i; j++) {
      volatility += Math.abs(src[j] - src[j - 1]);
    }
    const er = volatility === 0 ? 0 : change / volatility;

    // ---- Smoothing constant ----
    const fastest = 2 / (fastLength + 1);
    const slowest = 2 / (slowLength + 1);
    const sc = Math.pow(er * (fastest - slowest) + slowest, 2);

    // ---- Recursive KAMA ----
    kama[i] = kama[i - 1] + sc * (src[i] - kama[i - 1]);
  }

  return kama[n - 1];
}

//real kama

export function computeEfficientKAMA(
  src: number[],
  length: number = 14,
  fastLength: number = 2,
  slowLength: number = 30,
  hpPeriod: number = 48
): number | null {
  const n = src.length;
  if (n < length + 2) return null;

  //---apply median ---
  src[src.length - 1] = medianOfLast(src, 5)

  // ---- High-pass filter ----
  const hp: number[] = new Array(n).fill(0);
  const alpha1 = (Math.cos(0.707 * 2 * Math.PI / hpPeriod) + Math.sin(0.707 * 2 * Math.PI / hpPeriod) - 1) /
    Math.cos(0.707 * 2 * Math.PI / hpPeriod);

  for (let i = 2; i < n; i++) {
    hp[i] = (1 - alpha1 / 2) ** 2 * (src[i] - 2 * src[i - 1] + src[i - 2]) +
      2 * (1 - alpha1) * hp[i - 1] -
      (1 - alpha1) ** 2 * hp[i - 2];
  }

  // ---- Reusable arrays ----
  const corr = new Array(length).fill(0);
  const cosinePart = new Array(length).fill(0);
  const sinePart = new Array(length).fill(0);
  const sqSum = new Array(length).fill(0);
  const r1 = new Array(length).fill(0);
  const r2 = new Array(length).fill(0);

  let kama = src[length]; // initial KAMA

  // ---- Loop over candles ----
  for (let i = length + 1; i < n; i++) {
    // ---- Compute correlations ----
    for (let lag = 0; lag < length; lag++) {
      let sx = 0, sy = 0, sxx = 0, syy = 0, sxy = 0;
      const m = lag;
      for (let count = 0; count <= m; count++) {
        const x = hp[count];
        const y = hp[lag + count];
        sx += x; sy += y;
        sxx += x * x; sxy += x * y; syy += y * y;
      }
      const denom = Math.sqrt((m * sxx - sx * sx) * (m * syy - sy * sy));
      corr[lag] = denom > 0 ? (m * sxy - sx * sy) / denom : 0;
    }

    // ---- Compute power spectrum ----
    let maxPwr = 0;
    for (let period = 8; period < length; period++) {
      cosinePart[period] = 0;
      sinePart[period] = 0;
      for (let n2 = 8; n2 < length; n2++) {
        cosinePart[period] += corr[n2] * Math.cos((360 * n2) / period);
        sinePart[period] += corr[n2] * Math.sin((360 * n2) / period);
      }
      sqSum[period] = cosinePart[period] ** 2 + sinePart[period] ** 2;

      r2[period] = r1[period];
      r1[period] = 0.2 * sqSum[period] ** 2 + 0.8 * r2[period];
      if (r1[period] > maxPwr) maxPwr = r1[period];
    }

    // ---- Dominant cycle ----
    let spx = 0, sp = 0;
    for (let period = 8; period < length; period++) {
      const p = r1[period] / maxPwr;
      if (p >= 0.5) { spx += period * p; sp += p; }
    }
    let dominantCycle = sp !== 0 ? spx / sp : 8;
    if (dominantCycle < 8) dominantCycle = 8;
    if (dominantCycle > 14) dominantCycle = 14;

    // ---- Efficiency ratio ----
    const dc = Math.floor(dominantCycle);
    const change = Math.abs(src[i] - src[i - dc]);
    let volatility = 0;
    for (let j = i - dc + 1; j <= i; j++) volatility += Math.abs(src[j] - src[j - 1]);
    const er = volatility === 0 ? 0 : change / volatility;

    // ---- Smoothing constant ----
    const fastest = 2 / (fastLength + 1);
    const slowest = 2 / (slowLength + 1);
    const sc = Math.pow(er * (fastest - slowest) + slowest, 2);

    // ---- Recursive KAMA ----
    kama = kama + sc * (src[i] - kama);
  }

  return kama;
}
//real kama
export function computeTradingViewKAMALast(
  src: number[],                 // source series (ohlc4 recommended)
  length: number = 14,           // length param from the script
  fastLength: number = 2,
  slowLength: number = 30,
  hpPeriod: number = 48
): number | null {
  const n = src.length;
  if (n < length + 3) return null; // need a few bars for filters

  const pi = 2 * Math.asin(1);

  // small typed arrays (reused)
  const corr = new Float64Array(length);
  const cosinePart = new Float64Array(length);
  const sinePart = new Float64Array(length);
  const sqSum = new Float64Array(length);
  const r1 = new Float64Array(length);
  const r2 = new Float64Array(length);
  const pwr = new Float64Array(length);

  // recursive state variables
  let avg_length = 0;
  let hpPrev1 = 0, hpPrev2 = 0;      // hp[i-1], hp[i-2]
  let filtPrev1 = 0, filtPrev2 = 0;  // filt[i-1], filt[i-2]
  let max_pwr = 0;

  // KAMA state
  let kama = src[0];

  // constants used in loops
  const alpha1_const = (Math.cos(0.707 * 2 * pi / hpPeriod) + Math.sin(0.707 * 2 * pi / hpPeriod) - 1) /
    Math.cos(0.707 * 2 * pi / hpPeriod);
  const a1 = Math.exp(-1.414 * pi / 10);
  const b1 = 2 * a1 * Math.cos(1.414 * 180 / 10); // kept literal as in Pine
  const c2 = b1;
  const c3 = -a1 * a1;
  const c1 = 1 - c2 - c3;

  // helper to safe-index src/hp (like nz in Pine - use 0 for out of range)
  const safe = (arr: number[], idx: number) => (idx >= 0 && idx < arr.length ? arr[idx] : 0);

  // iterate bars exactly as Pine does, updating recursive state
  for (let i = 0; i < n; i++) {
    // --- high-pass filter (hp) ---
    // hp := (1-alpha1/2)*(1-alpha1/2)*(src-2*src[1]+src[2]) + 2*(1-alpha1)*nz(hp[1]) - (1-alpha1)*(1-alpha1)*nz(hp[2])
    const s0 = safe(src, i);
    const s1 = safe(src, i - 1);
    const s2 = safe(src, i - 2);

    const oneMinusAlpha1 = 1 - alpha1_const;
    const hp_i = (oneMinusAlpha1 / 2) * (oneMinusAlpha1 / 2) * (s0 - 2 * s1 + s2)
      + 2 * oneMinusAlpha1 * hpPrev1
      - (oneMinusAlpha1 * oneMinusAlpha1) * hpPrev2;

    // shift hp history
    hpPrev2 = hpPrev1;
    hpPrev1 = hp_i;

    // --- super-smoother filter (filt) ---
    // filt := c1*(hp+hp[1])/2 + c2*nz(filt[1]) + c3*nz(filt[2])
    const filt_i = c1 * (hp_i + hpPrev1) / 2 + c2 * filtPrev1 + c3 * filtPrev2;

    filtPrev2 = filtPrev1;
    filtPrev1 = filt_i;

    // store filt values temporarily into an array-like window for correlation.
    // We'll use a small buffer window read directly from filt history by recomputing when needed.
    // To compute correlations exactly as Pine, we need access to filt[count] for count up to length-1.
    // For efficiency, when i < length we will treat missing earlier filt as 0 (matches nz behavior in early bars).

    // Only compute spectral correlation once we have at least 'length' samples (but Pine computes even earlier with nz behavior).
    // We'll follow Pine: compute for every bar using available filt history (missing treated as 0).
    // Build local window of filt values for indices [i - (length - 1) ... i] mapped to 0..length-1
    const windowF = new Float64Array(length);
    for (let k = 0; k < length; k++) {
      const idx = i - (length - 1) + k; // maps k-> absolute index
      if (idx < 0) windowF[k] = 0;
      else if (idx === i) windowF[k] = filt_i;
      else if (idx === i - 1) windowF[k] = filtPrev1;
      else if (idx === i - 2) windowF[k] = filtPrev2;
      else windowF[k] = 0; // earlier values not kept (treated as nz->0)
    }

    // --- compute pearson correlations for lags 0..length-1 ---
    // corr[lag] computed from windowF[count] and windowF[lag+count]
    for (let lag = 0; lag < length; lag++) {
      let sx = 0, sy = 0, sxx = 0, syy = 0, sxy = 0;
      const m = lag; // m in Pine is lag or avg_length based; script sets m := avg_length; if avg_length==0, m := lag
      for (let count = 0; count <= m; count++) {
        const x = windowF[count];
        const y = windowF[lag + count] || 0;
        sx += x;
        sy += y;
        sxx += x * x;
        sxy += x * y;
        syy += y * y;
      }
      const denom = Math.sqrt((m * sxx - sx * sx) * (m * syy - sy * sy));
      corr[lag] = denom > 0 ? (m * sxy - sx * sy) / denom : 0;
    }

    // --- cosine/sine parts & sqSum for periods 8..length-1 ---
    for (let period = 8; period < length; period++) {
      let csum = 0;
      let ssum = 0;
      for (let n2 = 8; n2 < length; n2++) {
        // keep the exact trig expression from Pine: cos(360*n2/period) and sin(360*n2/period)
        const angle = (360 * n2) / period; // intentionally not converted to degrees->radians to match Pine code literal
        const corrVal = corr[n2] || 0;
        csum += corrVal * Math.cos(angle);
        ssum += corrVal * Math.sin(angle);
      }
      cosinePart[period] = csum;
      sinePart[period] = ssum;
      sqSum[period] = csum * csum + ssum * ssum;
    }

    // --- smooth power spectrum r1/r2 like Pine (r1 := .2*sq_sum^2 + .8*r2) and track max_pwr ---
    max_pwr *= 0.991; // Shrink previous max like Pine's `max_pwr := .991*max_pwr`
    for (let period = 8; period < length; period++) {
      r2[period] = r1[period];
      r1[period] = 0.2 * sqSum[period] * sqSum[period] + 0.8 * r2[period];
      if (r1[period] > max_pwr) max_pwr = r1[period];
    }

    // --- normalize power and find dominant cycle center of gravity ---
    for (let period = 8; period < length; period++) {
      pwr[period] = max_pwr !== 0 ? r1[period] / max_pwr : 0;
    }
    let spx = 0, sp = 0;
    for (let period = 8; period < length; period++) {
      if (pwr[period] >= 0.5) {
        spx += period * pwr[period];
        sp += pwr[period];
      }
    }
    let dominant_cycle = sp !== 0 ? spx / sp : 8;
    if (dominant_cycle < 8) dominant_cycle = 8;
    if (dominant_cycle > 14) dominant_cycle = 14;

    // --- Efficiency ratio (ER) computed over dominant_cycle using src (not hp) as in Pine ---
    const dc = Math.floor(dominant_cycle);
    const idxNow = i;
    const idxAgo = i - dc;
    const change = Math.abs(safe(src, idxNow) - safe(src, idxAgo));
    let volatility = 0;
    for (let j = idxAgo + 1; j <= idxNow; j++) {
      volatility += Math.abs(safe(src, j) - safe(src, j - 1));
    }
    const er = volatility === 0 ? 0 : change / volatility;

    // --- smoothing constant & KAMA update ---
    const fastest = 2 / (fastLength + 1);
    const slowest = 2 / (slowLength + 1);
    const sc = Math.pow(er * (fastest - slowest) + slowest, 2);

    // KAMA recursion uses previous KAMA value (kama variable)
    // Pine does: kama := nz(kama[1]) + sc*(src - nz(kama[1]))
    // We follow same recursion: kama = prevKama + sc*(src_i - prevKama)
    const prevKama = kama;
    const src_i = safe(src, i);
    kama = prevKama + sc * (src_i - prevKama);
  }

  return kama;
}


function medianOfLast(src: number[], window: number): number {
  const n = src.length;
  const start = Math.max(0, n - window);
  const slice = src.slice(start, n).sort((a, b) => a - b);
  const mid = Math.floor(slice.length / 2);

  return slice.length % 2 === 0
    ? (slice[mid - 1] + slice[mid]) / 2
    : slice[mid];
}


export function computeEfficientKAMA2(
  src: number[],
  length: number = 14,
  fastLength: number = 2,
  slowLength: number = 30,
  hpPeriod: number = 48
): number | null {
  const n = src.length;
  if (n < length + 2) return null;

  // Apply median of last 5 values
  src[src.length - 1] = medianOfLast(src, 5);

  // High-pass filter
  const hp: number[] = new Array(n).fill(0);
  const alpha1 = (Math.cos(0.707 * 2 * Math.PI / hpPeriod) + Math.sin(0.707 * 2 * Math.PI / hpPeriod) - 1) /
    Math.cos(0.707 * 2 * Math.PI / hpPeriod);

  for (let i = 2; i < n; i++) {
    hp[i] = (1 - alpha1 / 2) ** 2 * (src[i] - 2 * src[i - 1] + src[i - 2]) +
      2 * (1 - alpha1) * hp[i - 1] -
      (1 - alpha1) ** 2 * hp[i - 2];
  }

  // Variables for KAMA
  let kama = src[length]; // initial KAMA
  const fastest = 2 / (fastLength + 1);
  const slowest = 2 / (slowLength + 1);

  // Arrays for correlation, power spectrum, etc.
  const corr = new Array(length).fill(0);
  const cosinePart = new Array(length).fill(0);
  const sinePart = new Array(length).fill(0);
  const sqSum = new Array(length).fill(0);
  const r1 = new Array(length).fill(0);
  const r2 = new Array(length).fill(0);

  // Loop over candles, starting from 'length + 1' to 'n'
  for (let i = length + 1; i < n; i++) {
    // Recalculate correlations only once for this 'i' value
    for (let lag = 0; lag < length; lag++) {
      let sx = 0, sy = 0, sxx = 0, syy = 0, sxy = 0;
      const m = lag;
      for (let count = 0; count <= m; count++) {
        const x = hp[count];
        const y = hp[lag + count];
        sx += x; sy += y;
        sxx += x * x; sxy += x * y; syy += y * y;
      }
      const denom = Math.sqrt((m * sxx - sx * sx) * (m * syy - sy * sy));
      corr[lag] = denom > 0 ? (m * sxy - sx * sy) / denom : 0;
    }

    // Precompute the power spectrum components only once
    let maxPwr = 0;
    for (let period = 8; period < length; period++) {
      cosinePart[period] = 0;
      sinePart[period] = 0;
      for (let n2 = 8; n2 < length; n2++) {
        cosinePart[period] += corr[n2] * Math.cos((360 * n2) / period);
        sinePart[period] += corr[n2] * Math.sin((360 * n2) / period);
      }
      sqSum[period] = cosinePart[period] ** 2 + sinePart[period] ** 2;

      r2[period] = r1[period];
      r1[period] = 0.2 * sqSum[period] ** 2 + 0.8 * r2[period];
      if (r1[period] > maxPwr) maxPwr = r1[period];
    }

    // Dominant cycle computation - simplified
    let spx = 0, sp = 0;
    for (let period = 8; period < length; period++) {
      const p = r1[period] / maxPwr;
      if (p >= 0.5) {
        spx += period * p;
        sp += p;
      }
    }
    let dominantCycle = sp !== 0 ? spx / sp : 8;
    dominantCycle = Math.min(Math.max(dominantCycle, 8), 14);

    // Calculate the Efficiency Ratio (ER)
    const dc = Math.floor(dominantCycle);
    const change = Math.abs(src[i] - src[i - dc]);
    let volatility = 0;
    for (let j = i - dc + 1; j <= i; j++) {
      volatility += Math.abs(src[j] - src[j - 1]);
    }
    const er = volatility === 0 ? 0 : change / volatility;

    // Calculate the smoothing constant (SC)
    const sc = Math.pow(er * (fastest - slowest) + slowest, 2);

    // Calculate the new KAMA value
    kama = kama + sc * (src[i] - kama);
  }

  return kama;
}
export function computeEfficientKAMA3(
  src: number[],
  length: number = 14,
  fastLength: number = 2,
  slowLength: number = 30,
  hpPeriod: number = 48
): number | null {
  const n = src.length;
  if (n < length + 2) return null;

  // --- MEDIAN FIX ---
  src[n - 1] = medianOfLast(src, 5);

  // --- HIGH-PASS FILTER ---
  const hp = new Array(n).fill(0);
  const w = 0.707 * 2 * Math.PI / hpPeriod;
  const alpha1 = (Math.cos(w) + Math.sin(w) - 1) / Math.cos(w);

  for (let i = 2; i < n; i++) {
    const a = (1 - alpha1 / 2) ** 2;
    const b = 2 * (1 - alpha1);
    const c = (1 - alpha1) ** 2;
    hp[i] = a * (src[i] - 2 * src[i - 1] + src[i - 2]) + b * hp[i - 1] - c * hp[i - 2];
  }

  // --- PRECOMPUTE SIN/COS TABLE ---
  const cosT: number[][] = [];
  const sinT: number[][] = [];

  for (let p = 0; p < length; p++) {
    cosT[p] = [];
    sinT[p] = [];
    for (let j = 0; j < length; j++) {
      const ang = (2 * Math.PI * j) / p || 0;
      cosT[p][j] = Math.cos(ang);
      sinT[p][j] = Math.sin(ang);
    }
  }

  // RMA smoothing arrays
  const r1 = new Array(length).fill(0);
  const r2 = new Array(length).fill(0);

  let kama = src[length];
  const fastest = 2 / (fastLength + 1);
  const slowest = 2 / (slowLength + 1);

  // Preallocate correlation arrays
  let sx = new Array(length).fill(0);
  let sy = new Array(length).fill(0);
  let sxx = new Array(length).fill(0);
  let syy = new Array(length).fill(0);
  let sxy = new Array(length).fill(0);

  // Initialize rolling correlation windows
  for (let lag = 0; lag < length; lag++) {
    for (let k = 0; k <= lag; k++) {
      const x = hp[k];
      const y = hp[k + lag];
      sx[lag] += x;
      sy[lag] += y;
      sxx[lag] += x * x;
      syy[lag] += y * y;
      sxy[lag] += x * y;
    }
  }

  // --- MAIN LOOP ---
  for (let i = length + 1; i < n; i++) {
    // rolling update for correlations
    for (let lag = 0; lag < length; lag++) {
      const oldX = hp[i - lag - 1];
      const oldY = hp[i - 1];

      const newX = hp[i - lag];
      const newY = hp[i];

      sx[lag] += newX - oldX;
      sy[lag] += newY - oldY;
      sxx[lag] += newX * newX - oldX * oldX;
      syy[lag] += newY * newY - oldY * oldY;
      sxy[lag] += newX * newY - oldX * oldY;
    }

    // compute correlation values quickly
    const corr = new Array(length).fill(0);
    for (let lag = 0; lag < length; lag++) {
      const m = lag;
      const denom = Math.sqrt((m * sxx[lag] - sx[lag] ** 2) * (m * syy[lag] - sy[lag] ** 2));
      corr[lag] = denom > 0 ? (m * sxy[lag] - sx[lag] * sy[lag]) / denom : 0;
    }

    // POWER SPECTRUM (fast using precomputed sin/cos)
    let maxP = 0;
    for (let p = 8; p < length; p++) {
      let cp = 0, sp = 0;

      for (let k = 8; k < length; k++) {
        cp += corr[k] * cosT[p][k];
        sp += corr[k] * sinT[p][k];
      }

      const ps = cp * cp + sp * sp;
      r2[p] = r1[p];
      r1[p] = 0.2 * ps * ps + 0.8 * r2[p];

      if (r1[p] > maxP) maxP = r1[p];
    }

    // DOMINANT CYCLE
    let num = 0, den = 0;
    for (let p = 8; p < length; p++) {
      const pr = r1[p] / maxP;
      if (pr >= 0.5) {
        num += p * pr;
        den += pr;
      }
    }

    let dc = den !== 0 ? num / den : 8;
    dc = Math.min(Math.max(dc, 8), 14);

    const dci = Math.floor(dc);

    // ER
    const change = Math.abs(src[i] - src[i - dci]);
    let vol = 0;
    for (let j = i - dci + 1; j <= i; j++) vol += Math.abs(src[j] - src[j - 1]);
    const er = vol === 0 ? 0 : change / vol;

    // SC
    const sc = (er * (fastest - slowest) + slowest) ** 2;

    // KAMA
    kama = kama + sc * (src[i] - kama);
  }

  return kama;
}



export type KAMASourceMode = "raw" | "log" | "custom";

interface ComputeKamaOptions {
  length: number;        // c1
  fastLength: number;    // fast alpha length
  slowLength: number;    // slow alpha length
  mode: KAMASourceMode;  // "raw" | "log" | "custom"
  source?: number[];     // optional custom price array
}

export function computeKAMASimple(
  closes: number[],
  options: ComputeKamaOptions
): number | null {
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
