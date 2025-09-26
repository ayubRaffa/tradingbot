/**
 * Technical indicators for breakout detection
 */


import { BOT_CONFIG } from './config';
import { BollingerBand, KlineData, OrderBook, TradeBuffer } from './types';
import logger from './logger';
import { adx as computeAdx } from 'technicalindicators';



export function computeATR_Wilder_Last(candlesArr: KlineData[], period = BOT_CONFIG.ST_ATR_PERIOD): number | null {
  if (candlesArr.length < period + 1) return null; // need at least period+1 candles

  const TR: number[] = [];
  for (let i = 1; i < candlesArr.length; i++) {
    const cur = candlesArr[i];
    const prev = candlesArr[i - 1];
    const tr = Math.max(
      cur.high - cur.low,
      Math.abs(cur.high - prev.close),
      Math.abs(cur.low - prev.close)
    );
    TR.push(tr);
  }

  // First ATR = SMA of first `period` TRs
  let atr = TR.slice(0, period).reduce((s, x) => s + x, 0) / period;

  // Roll forward until the last TR
  for (let i = period; i < TR.length; i++) {
    atr = (atr * (period - 1) + TR[i]) / period;
  }

  return atr; // last ATR only
}

/**
 * computeATR_Wilder:
 * - returns array of ATR values (same index as candles, undefined for first entries until enough data)
 * - uses Wilder smoothing: first ATR is simple average of first 'period' TRs, then ATR(i) = (ATR(i-1)*(period-1) + TR(i))/period
 */
function computeATR_Wilder(candlesArr: KlineData[], period: number = BOT_CONFIG.ST_ATR_PERIOD): (number | null)[] {
  if (candlesArr.length < 2) return [];
  const TR: number[] = [];
  for (let i = 1; i < candlesArr.length; i++) {
    const cur = candlesArr[i];
    const prev = candlesArr[i - 1];
    const tr = Math.max(cur.high - cur.low, Math.abs(cur.high - prev.close), Math.abs(cur.low - prev.close));
    TR.push(tr);
  }
  const atrArr: (number | null)[] = new Array(candlesArr.length).fill(null); // keep alignment with candles
  if (TR.length < period) {
    // not enough TRs to compute first ATR
    return atrArr;
  }
  // first ATR = avg of first 'period' TRs, aligned to candles index = period (since TR started at index1)
  let atr = TR.slice(0, period).reduce((s, x) => s + x, 0) / period;
  atrArr[period] = atr;
  for (let i = period; i < TR.length; i++) {
    atr = (atr * (period - 1) + TR[i]) / period;
    atrArr[i + 1] = atr; // TR index i corresponds to candle index i+1
  }
  return atrArr;
}

/**
 * Compute SuperTrend state for the latest candle
 */


// export function computeSuperTrendState(klines: KlineData[], atrPeriod: number = BOT_CONFIG.ST_ATR_PERIOD, multiplier = BOT_CONFIG.ST_MULTIPLIER): { adx: number, trend: "long" | "short", atr: number } {
//   const candlesArr = klines.slice(-atrPeriod - 2)
//   const atrArr = computeATR_Wilder(candlesArr, atrPeriod);
//   const atr = atrArr[atrArr.length - 1]
//   if (candlesArr.length < atrPeriod + 2) {
//     console.log("🚀 ~ computeSuperTrendState ~ candlesArr.length:", candlesArr.length)
//     console.log("🚀 ~ computeSuperTrendState ~ atrPeriod:", atrPeriod + 2)
//     logger.error("missing info")

//   }; // insufficient data, default "short" conservative

//   let finalUpper: number | null = null;
//   let finalLower: number | null = null;
//   let supertrend: number | null = null;
//   let trendIsLong = true;

//   for (let i = 0; i < candlesArr.length; i++) {
//     const c = candlesArr[i];
//     const atr = atrArr[i];
//     if (atr == null) {
//       // not enough data yet; skip building
//       continue;
//     }
//     const basicUpper = (c.high + c.low) / 2 + multiplier * atr;
//     const basicLower = (c.high + c.low) / 2 - multiplier * atr;

//     if (finalUpper == null) finalUpper = basicUpper;
//     if (finalLower == null) finalLower = basicLower;

//     // finalUpper logic
//     if (basicUpper < finalUpper || candlesArr[i - 1] && candlesArr[i - 1].close > finalUpper) {
//       finalUpper = basicUpper;
//     }
//     // finalLower logic
//     if (basicLower > finalLower || candlesArr[i - 1] && candlesArr[i - 1].close < finalLower) {
//       finalLower = basicLower;
//     }

//     // determine Supertrend: if previous supertrend was finalUpper and close <= finalUpper -> trend short, else long
//     if (supertrend == null) {
//       supertrend = finalUpper;
//       trendIsLong = c.close > supertrend;
//     } else {
//       if (trendIsLong) {
//         if (c.close < finalLower) {
//           // flip to short
//           trendIsLong = false;
//           supertrend = finalUpper; // store last relevant
//         } else {
//           supertrend = finalLower; // stay long
//         }
//       } else {
//         if (c.close > finalUpper) {
//           // flip to long
//           trendIsLong = true;
//           supertrend = finalLower;
//         } else {
//           supertrend = finalUpper;
//         }
//       }
//     }
//   }



//   return { trend: trendIsLong ? "long" : "short", atr, adx: computeADX(candlesArr, atrPeriod) }
// }
export function computeSuperTrendState(
  klines: KlineData[],
  atrPeriod: number = BOT_CONFIG.ST_ATR_PERIOD,
  multiplier = BOT_CONFIG.ST_MULTIPLIER
): { trend: "long" | "short"; atr: number } {
  if (!klines || klines.length === 0) {
    console.log('klies.length', klines.length)
    return { trend: "short", atr: 0 };
  }

  // Ensure oldest -> newest
  let candles = klines.slice();
  // if (
  //   (candles[0] as any).openTime &&
  //   (candles[0] as any).openTime > (candles[candles.length - 1] as any).openTime
  // ) {
  //   candles = candles.reverse();
  // }

  const atrArr = computeATR_Wilder(candles, atrPeriod);
  // const adx = computeADX(candles, atrPeriod);

  // find first index where ATR is valid
  const start = atrArr.findIndex((v) => v != null);
  if (start < 0 || candles.length < atrPeriod + 2) {
    logger.error("missing info");
    return { trend: "short", atr: atrArr[atrArr.length - 1] ?? 0 };
  }

  const n = candles.length;
  const finalUpper = new Array<number | null>(n).fill(null);
  const finalLower = new Array<number | null>(n).fill(null);
  const supertrend = new Array<number | null>(n).fill(null);
  const trendIsLong = new Array<boolean>(n).fill(false);

  // initialize at first valid ATR index
  for (let i = start; i < n; i++) {
    const c = candles[i];
    const atrVal = atrArr[i]!;
    const basicUpper = (c.high + c.low) / 2 + multiplier * atrVal;
    const basicLower = (c.high + c.low) / 2 - multiplier * atrVal;

    if (i === start) {
      finalUpper[i] = basicUpper;
      finalLower[i] = basicLower;
      supertrend[i] = finalUpper[i];
      trendIsLong[i] = c.close > (supertrend[i] as number);
      continue;
    }

    const prevFU = finalUpper[i - 1] as number;
    const prevFL = finalLower[i - 1] as number;

    // use previous final bands when deciding
    finalUpper[i] =
      basicUpper < prevFU || candles[i - 1].close > prevFU ? basicUpper : prevFU;
    finalLower[i] =
      basicLower > prevFL || candles[i - 1].close < prevFL ? basicLower : prevFL;

    const prevST = supertrend[i - 1] as number;
    const prevWasShort = prevST === prevFU;

    if (prevWasShort) {
      // previous supertrend was the upper band
      if (c.close <= finalUpper[i]) {
        supertrend[i] = finalUpper[i];
        trendIsLong[i] = false;
      } else {
        supertrend[i] = finalLower[i];
        trendIsLong[i] = true;
      }
    } else {
      // previous supertrend was the lower band
      if (c.close >= finalLower[i]) {
        supertrend[i] = finalLower[i];
        trendIsLong[i] = true;
      } else {
        supertrend[i] = finalUpper[i];
        trendIsLong[i] = false;
      }
    }
  }

  const lastIdx = n - 1;
  return {
    trend: trendIsLong[lastIdx] ? "long" : "short",
    atr: atrArr[lastIdx] ?? 0,
    // adx: adx ?? 0,
  };
}

/**
 * safeAvg - compute average of numbers
 */
function safeAvg(arr: number[]): number {
  if (!arr.length) return 0;
  return arr.reduce((s, x) => s + x, 0) / arr.length;
}

/**
 * computeADX
 * - Returns ADX( period ) computed using standard Wilder smoothing
 * - Input: candles array with {high, low, close}, must be ordered oldest -> newest
 * - Implementation notes in comments below
 */

// export function computeADX(candlesArr: KlineData[], period: number = BOT_CONFIG.ADX_PERIOD): number {
//   const data = candlesArr.slice(); // copy
//   if (data.length < period + 2) return 0; // not enough data

//   // 1) compute True Range (TR), +DM, -DM arrays
//   const TR: number[] = [];
//   const plusDM: number[] = [];
//   const minusDM: number[] = [];

//   for (let i = 1; i < data.length; i++) {
//     const cur = data[i];
//     const prev = data[i - 1];
//     const highDiff = cur.high - prev.high;
//     const lowDiff = prev.low - cur.low;

//     const tr = Math.max(cur.high - cur.low, Math.abs(cur.high - prev.close), Math.abs(cur.low - prev.close));
//     TR.push(tr);

//     plusDM.push(highDiff > lowDiff && highDiff > 0 ? highDiff : 0);
//     minusDM.push(lowDiff > highDiff && lowDiff > 0 ? lowDiff : 0);
//   }

//   // 2) Wilder's smoothing (first ATR/first smoothed DM are simple sums of first 'period' TR/+DM/-DM)
//   let atr = TR.slice(0, period).reduce((s, x) => s + x, 0);
//   let smPlusDM = plusDM.slice(0, period).reduce((s, x) => s + x, 0);
//   let smMinusDM = minusDM.slice(0, period).reduce((s, x) => s + x, 0);

//   // compute DX list for later ADX calc
//   const DXs: number[] = [];

//   // we'll now walk from index = period to end of arrays
//   for (let i = period; i < TR.length; i++) {
//     // Wilder smoothing: new = prev - (prev/period) + current
//     atr = atr - atr / period + TR[i];
//     smPlusDM = smPlusDM - smPlusDM / period + plusDM[i];
//     smMinusDM = smMinusDM - smMinusDM / period + minusDM[i];

//     const plusDI = (smPlusDM / atr) * 100;
//     const minusDI = (smMinusDM / atr) * 100;
//     const diff = Math.abs(plusDI - minusDI);
//     const sum = plusDI + minusDI;
//     const dx = sum === 0 ? 0 : (diff / sum) * 100;
//     DXs.push(dx);
//   }

//   if (DXs.length < period) {
//     // Not enough DXs to compute ADX properly; return average if possible
//     return safeAvg(DXs);
//   }

//   // ADX is Wilder-smoothed average of DXs. First ADX = avg of first 'period' DXs, then smoothed same way.
//   let adx = DXs.slice(0, period).reduce((s, x) => s + x, 0) / period;
//   // continue smoothing for remaining DXs
//   for (let i = period; i < DXs.length; i++) {
//     adx = (adx * (period - 1) + DXs[i]) / period;
//   }
//   return adx;
// }
export function computeADX(
  candlesArr: KlineData[],
  period = BOT_CONFIG.ADX_PERIOD
): { adx: number; plusDI: number; minusDI: number; trend: "bullish" | "bearish" | "range" } {
  const data = candlesArr.slice();
  if (data.length < period + 2) {
    return { adx: 0, plusDI: 0, minusDI: 0, trend: "range" };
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
    return { adx: safeAvg(DXs), plusDI: lastPlusDI, minusDI: lastMinusDI, trend: "range" };
  }

  let adx = DXs.slice(0, period).reduce((s, x) => s + x, 0) / period;
  for (let i = period; i < DXs.length; i++) {
    adx = (adx * (period - 1) + DXs[i]) / period;
  }

  // Decide trend
  let trend: "bullish" | "bearish" | "range";
  if (adx < 20) {
    trend = "range";
  } else if (lastPlusDI > lastMinusDI) {
    trend = "bullish";
  } else {
    trend = "bearish";
  }

  return { adx, plusDI: lastPlusDI, minusDI: lastMinusDI, trend };
}

function sumDepthQuoteNumeric(levels: [number, number][], top: number): number {
  const take = levels.slice(0, top);
  return take.reduce((acc, [p, s]) => {
    if (!isFinite(p) || !isFinite(s)) return acc;
    return acc + p * s;
  }, 0);
}
/** compute imbalance around mid-price within ±pct range using top levels (returns {imb, bidQ, askQ}) */
export function computeOrderbookImbalance(ob: OrderBook, coinPrice: number, pct: number, top: number) {
  // if (!ob.bids.length || !ob.asks.length) return { imb: 0.5, bidQ: 0, askQ: 0 };
  // const bestBid = ob.bids[0][0];
  // const bestAsk = ob.asks[0][0];
  // const mid = (bestBid + bestAsk) / 2;
  // const lower = mid * (1 - pct);
  // const upper = mid * (1 + pct);

  const bidsNear = ob.bids.filter(([price]) => price >= (coinPrice - (coinPrice * pct)));
  const asksNear = ob.asks.filter(([price]) => price <= (coinPrice + (coinPrice * pct)));

  const bidQ = sumDepthQuoteNumeric(bidsNear, top);
  const askQ = sumDepthQuoteNumeric(asksNear, top);
  const total = bidQ + askQ;
  const imb = total > 0 ? bidQ / total : 0.5;
  return { imb: imb.toFixed(1), bidQ: bidQ.toFixed(1), askQ: askQ.toFixed(1) };
}


export function publicTradeConf(TradeBuffer: TradeBuffer[]) {

  let buyQuote = 0;
  let sellQuote = 0;
  let buyersNum: number = 0;//= TradeBuffer.filter(t => t.side === "Buy").length
  let sellersNum: number = 0;

  for (const t of TradeBuffer) {
    const q = t.size * t.price;
    if (t.side === "Buy") {
      buyersNum++
      buyQuote += q;
    }
    else {
      sellersNum++
      sellQuote += q;
    }
  }
  const totalQuote = buyQuote + sellQuote;
  const buyRatio = totalQuote > 0 ? buyQuote / totalQuote : 0;



  return { buyRatio, buyersNum, sellersNum }
  // await sleep(2000)


}


//volume spike
// ---- Volume Spike ----
export function checkVolumeSpike(candles: KlineData[], lookback = 20): boolean {
  if (candles.length < lookback + 1) return false;
  const slice = candles.slice(-lookback - 1, -1);
  const avgVol = slice.reduce((a, b) => a + b.volume, 0) / lookback;
  const lastVol = candles[candles.length - 1].volume;
  return lastVol > avgVol * 1.2; // 50% above average = spike
}

export function computeRSI(candles: KlineData[], N = 0, period): number | null {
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

/**
 * Calculates Simple Moving Average (SMA)
 */
export function calculateSMA(prices: number[], period: number): number {
  if (prices.length < period) return 0;

  const sum = prices.slice(-period).reduce((total, price) => total + price, 0);
  return sum / period;
}

/**
 * Calculates Exponential Moving Average (EMA)
 */
export function calculateEMA(kline: KlineData[], period: number): number {
  const prices = kline.map(e => e.close)
  if (prices.length < period) return 0;

  const k = 2 / (period + 1);

  // Seed with SMA of first `period` values
  let ema = prices.slice(0, period).reduce((sum, p) => sum + p, 0) / period;

  // Continue EMA starting at index = period
  for (let i = period; i < prices.length; i++) {
    ema = prices[i] * k + ema * (1 - k);
  }

  return ema;
}


/**
 * Calculates Average True Range (ATR)
 */
// export function calculateATR(kline: KlineData[], period = 14): number {

//   const closes = kline.map(k => (k.close))
//   const highs = kline.map(k => (k.high))
//   const lows = kline.map(k => (k.low))
//   // const opens = kline.map(k => (k.open))

//   if (highs.length < period || lows.length < period || closes.length < period) {
//     logger.error("missing data")
//   };

//   const trueRanges: number[] = [];

//   for (let i = 1; i < highs.length; i++) {
//     const tr1 = highs[i] - lows[i];
//     const tr2 = Math.abs(highs[i] - closes[i - 1]);
//     const tr3 = Math.abs(lows[i] - closes[i - 1]);
//     trueRanges.push(Math.max(tr1, tr2, tr3));
//   }

//   return calculateSMA(trueRanges, period);
// }
export function calculateATR_Wilders(kline: KlineData[], period = 14): number {
  if (kline.length < period + 1) {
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
  candles: KlineData[]
): BollingerBand | null {
  const period = BOT_CONFIG.BOLLINGER_PERIOD
  const stdDevMultiplier = 2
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
    timestamp: candles[candles.length - 1].timestamp,
    sma,
    upper: sma + stdDevMultiplier * stdDev,
    lower: sma - stdDevMultiplier * stdDev,
  };
}


/**
 * Calculates volume spike ratio
 */
export function calculateVolumeSpike(currentVolume: number, volumeHistory: number[]): number {
  volumeHistory.length = Math.min(volumeHistory.length, BOT_CONFIG.VOLUME_AVERAGE_PERIOD)

  if (volumeHistory.length < BOT_CONFIG.VOLUME_AVERAGE_PERIOD) return 1;


  const biggestVolume = volumeHistory.sort()[volumeHistory.length - 1]

  // const averageVolume = volumeHistory.reduce((sum, vol) => sum + vol, 0) / volumeHistory.length;


  return currentVolume / biggestVolume;
}
export function isVolumeSurge(volumes: number[], lookBack = 15): boolean {
  if (volumes.length < lookBack + 1) return false;

  const recentVolumes = volumes.slice(-lookBack - 4, -4); // exclude last 3
  const avgVolume = recentVolumes.reduce((a, b) => a + b, 0) / lookBack;
  const currentVolume = volumes[volumes.length - 1];

  return currentVolume / avgVolume >= BOT_CONFIG.VOLUME_SPIKE_THRESHOLD;
}

export function IsATRSpike(atrArr: number[], lookBack = 20,): boolean {
  if (atrArr.length < lookBack + 1) return false;

  const currentATR = atrArr[atrArr.length - 1];
  const baselineArr = atrArr.slice(-lookBack - 1, -1);
  const avgBaseline =
    baselineArr.reduce((a, b) => a + b, 0) / baselineArr.length;

  console.log("🚀 ~ IsATRSpike ~ avgBaseline:", avgBaseline)
  return currentATR > avgBaseline * BOT_CONFIG.ATR_SPIKE_THRESHOLD;
}

export function calculateATR(candles: KlineData[], period = 14): number[] {
  const atr: number[] = [];
  for (let i = 1; i < candles.length; i++) {
    const high = candles[i].high;
    const low = candles[i].low;
    const prevClose = candles[i - 1].close;

    const tr = Math.max(
      high - low,
      Math.abs(high - prevClose),
      Math.abs(low - prevClose)
    );

    if (i < period) {
      atr.push(tr); // warming up
    } else {
      const prevAtr = atr[atr.length - 1];
      atr.push((prevAtr * (period - 1) + tr) / period); // Wilder smoothing
    }
  }
  return atr;
}