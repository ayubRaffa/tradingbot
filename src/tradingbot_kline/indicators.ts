/**
 * Technical indicators for breakout detection
 */


import { BOT_CONFIG } from './config';
import { BollingerBand, CoinMapData, OHLCV } from './types';



function safeAvg(arr: number[]): number {
  if (!arr.length) return 0;
  return arr.reduce((s, x) => s + x, 0) / arr.length;
}


export function toHeikenAshy(candles: OHLC[]): { open: number, high: number, low: number, close: number } {
  if (candles.length === 0) throw new Error("No candle data");

  const prevCandles = [...candles].slice(-10)

  let haOpen = (prevCandles[0].open + prevCandles[0].close) / 2;
  let haClose = (prevCandles[0].open + prevCandles[0].high + prevCandles[0].low + prevCandles[0].close) / 4;
  let haHigh = Math.max(prevCandles[0].high, haOpen, haClose);
  let haLow = Math.min(prevCandles[0].low, haOpen, haClose);

  for (let i = 1; i < prevCandles.length; i++) {
    const { open, high, low, close } = prevCandles[i];
    haClose = (open + high + low + close) / 4;
    haOpen = (haOpen + haClose) / 2;
    haHigh = Math.max(high, haOpen, haClose);
    haLow = Math.min(low, haOpen, haClose);
  }

  return { open: haOpen, high: haHigh, low: haLow, close: haClose };
}


export function computeADX(
  candlesArr: OHLC[],
  period = BOT_CONFIG.ADX_PERIOD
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
    const highDiff = cur.high - prev.high;
    const lowDiff = prev.low - cur.low;

    const tr = Math.max(
      cur.high - cur.low,
      Math.abs(cur.high - prev.close),
      Math.abs(cur.low - prev.close)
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
export function computeRSI(candles: OHLC[], period, N = 0,): number | null {
  const kline = candles.slice(0, candles.length - N)
  if (kline.length < period + 1) return null;

  let gains = 0;
  let losses = 0;

  for (let i = kline.length - period; i < kline.length; i++) {
    const change = candles[i].close - candles[i - 1].close;
    if (change > 0) gains += change;
    else losses -= change; // negative
  }

  const avgGain = gains / period;
  const avgLoss = losses / period;

  if (avgLoss === 0) return 100;
  const rs = avgGain / avgLoss;
  return 100 - 100 / (1 + rs);
}
export function calculateSMMA(prices: OHLC[], period: number): number | null {
  if (prices.length < period) {
    // Not enough data to compute initial SMMA
    return null;
  }

  // Step 1: Calculate initial SMMA (as SMA of the first N prices)
  const initialSMMA = prices.slice(0, period).reduce((sum, p) => sum + p.close, 0) / period;

  // Step 2: Loop from period to end to update SMMA step-by-step
  let smma = initialSMMA;

  for (let i = period; i < prices.length; i++) {
    smma = (smma * (period - 1) + prices[i].close) / period;
  }

  // Final smma is the value for the last candle
  return smma;
}
export function calculateSMMA2(prices: OHLC[], period: number): number | null {
  if (prices.length === 0) return null;

  let smma: number | null = null;

  for (let i = 0; i < prices.length; i++) {
    const close = prices[i].close;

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
export function calculateSMA(prices: OHLC[], period: number): number {
  if (prices.length < period) return 0;

  const sum = prices.slice(-period).reduce((total, kline) => total + kline.close, 0);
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
type OHLC = { open: number; high: number; low: number; close: number };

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
  ohlc: OHLC[],
  length: number,
  prevSMMA?: number
): number {
  const prices = ohlc.map(e => e.close)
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

  return smma;
}

export function getSMMA2(ohlc: OHLC[], length: number, prevSMMA?: number): number | null {
  const prices = ohlc.map(e => e.close);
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
  ohlc: OHLC[],
  length: number,
  prevEMA?: number
): number {
  const k = 2 / (length + 1);

  const prices = ohlc.map(e => e.close)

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
  return ema;
}


export function calculateATR_Wilders(kline: OHLC[], period = 14): number {
  if (kline.length < period + 1) {
    console.log("🚀 ~ calculateATR_Wilders ~ kline.length:", kline.length)
    return null
    throw new Error("Not enough data to compute ATR");
  }

  const trueRanges: number[] = [];

  for (let i = 1; i < kline.length; i++) {
    const high = kline[i].high;
    const low = kline[i].low;
    const prevClose = kline[i - 1].close;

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
  candles: OHLC[]
): BollingerBand | null {
  const period = BOT_CONFIG.BOLLINGER_PERIOD
  const stdDevMultiplier = BOT_CONFIG.STD_DEV_MULTIPLIER
  if (candles.length < period) {
    return
  };

  const slice = candles.slice(-period);
  const closes = slice.map(c => c.close);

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


export function isSpikeSurge(s: number[], type: "volume" | "atr"): boolean {
  const recents = s.slice(0, -5); // exclude last 3
  const highest = recents.sort((a, b) => b - a)[0]
  const current = s[s.length - 1];
  const threshold = type === "atr" ? BOT_CONFIG.ATR_SPIKE_THRESHOLD : BOT_CONFIG.VOLUME_SPIKE_THRESHOLD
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
  candles: OHLC[],
  indicator: number[],
  lookBack = 5,
  minDiffPct = 0.003
): Divergence[] {
  const prices = candles.map(c => c.close)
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

export function directionalAgreement(btc: OHLC[] | CoinMapData["heiken"][], coin: OHLC[] | CoinMapData["heiken"][], returnCount: number, length: number) {
  const results: number[] = []
  let delayedCoin = [...coin].slice(-length)
  const Btc = [...btc].slice(-length)
  for (let j = 1; j <= returnCount; j++) {
    delayedCoin = delayedCoin.slice(1)
    let same = 0;
    const total = Math.min(Btc.length, delayedCoin.length);
    for (let i = 0; i < total; i++) {
      const dirBTC = Btc[i].close > Btc[i].open ? 1 : Btc[i].close < Btc[i].open ? -1 : 0;
      const dirCoin = delayedCoin[i].close > delayedCoin[i].open ? 1 : delayedCoin[i].close < delayedCoin[i].open ? -1 : 0;
      if (dirBTC === dirCoin) same++;
    }
    results.push(+(same / total).toFixed(2)); // percentage of same-direction moves
  }
  return results

}
