/**
 * Technical indicators for breakout detection
 */


import { BOT_CONFIG } from './config';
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
export function computeBollingerBandVWMA(candles: OHLCVT[], period: number, stdDevMultiplier = 2): BollingerBand | null {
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


export function computeFDI(ohlc: OHLCVT[], length: number = 100): number | null {

  const closes = ohlc.map(c => c.c);
  const len = closes.length;

  if (len < length + 1) return null;

  const start = len - length;

  // Calculate total price path distance
  let totalDist = 0;
  for (let i = start + 1; i < len; i++) {
    totalDist += Math.abs(closes[i] - closes[i - 1]);
  }

  if (totalDist === 0) return 1.0; // perfectly flat → lowest fractal dimension

  const n = length;
  const fdi = (Math.log(n) - Math.log(totalDist)) / Math.log(n);

  return fdi;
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
