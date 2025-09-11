/**
 * Technical indicators for breakout detection
 */
import { getCurrentRegime } from './market-regime';

import { TRADING_CONFIG } from './config';
import { BandSignal, BollingerBand, KlineData } from './types';
import { traderBoy } from './alerts/telegram';
import logger from './logger';


/**
 * Calculates dynamic breakout threshold based on volatility
 */
export function calculateDynamicBreakoutThreshold(
  currentPrice: number,
  atr: number,
  baseThreshold: number = 1.5
): number {
  const regime = getCurrentRegime();
  const volatilityRatio = (atr / currentPrice) * 100;

  // Higher volatility requires larger breakout thresholds
  if (volatilityRatio > 3) {
    return baseThreshold * 1.5;
  } else if (volatilityRatio > 2) {
    return baseThreshold * 1.25;
  } else if (volatilityRatio < 1) {
    return baseThreshold * 0.8;
  }

  return baseThreshold;
}

/**
 * Calculates Relative Strength Index (RSI)
 */
export function calculateRSI(prices: number[], period: number = TRADING_CONFIG.RSI_PERIOD): number {
  if (prices.length < period + 1) return 50;

  let gains = 0;
  let losses = 0;

  for (let i = 1; i <= period; i++) {
    const difference = prices[i] - prices[i - 1];
    if (difference >= 0) {
      gains += difference;
    } else {
      losses -= difference;
    }
  }

  if (losses === 0) return 100;
  const rs = gains / losses;
  return 100 - (100 / (1 + rs));
}
/**
 * Calculates dynamic multiplier based on volatility
 */
function calculateDynamicMultiplier(atrPercent: number): number {
  if (atrPercent > 3) return 3.5 // 1.5;    // High volatility
  if (atrPercent > 2) return 2// 1.25;   // Medium-high volatility
  if (atrPercent > 1) return 1.5 // 1.0;    // Medium volatility
  return 1;// .8                        // Low volatility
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
export function calculateEMA(prices: number[], period: number): number {
  if (prices.length < period) return 0;

  const k = 2 / (period + 1);
  let ema = prices[0];

  for (let i = 1; i < prices.length; i++) {
    ema = prices[i] * k + ema * (1 - k);
  }

  return ema;
}

/**
 * Calculates Average True Range (ATR)
 */
export function calculateATR(kline: KlineData[], period = 10): number {

  const closes = kline.map(k => (k.close))
  const highs = kline.map(k => (k.high))
  const lows = kline.map(k => (k.low))
  // const opens = kline.map(k => (k.open))

  if (highs.length < period || lows.length < period || closes.length < period) {
    logger.error("missing data")
  };

  const trueRanges: number[] = [];

  for (let i = 1; i < highs.length; i++) {
    const tr1 = highs[i] - lows[i];
    const tr2 = Math.abs(highs[i] - closes[i - 1]);
    const tr3 = Math.abs(lows[i] - closes[i - 1]);
    trueRanges.push(Math.max(tr1, tr2, tr3));
  }

  return calculateSMA(trueRanges, period);
}

/**
 * Calculates Bollinger Bands
 */




function computeBollingerBands(
  candles: KlineData[],
  period = 20,
  stdDevMultiplier = 2
): BollingerBand[] {
  const results: BollingerBand[] = [];

  for (let i = period - 1; i < candles.length; i++) {
    const slice = candles.slice(i - period + 1, i + 1);
    const closes = slice.map(c => c.close);

    // mean
    const sma = closes.reduce((a, b) => a + b, 0) / period;

    // variance -> std dev
    const variance =
      closes.reduce((sum, c) => sum + Math.pow(c - sma, 2), 0) / period;
    const stdDev = Math.sqrt(variance);

    results.push({
      timestamp: candles[i].timestamp,
      sma,
      upper: sma + stdDevMultiplier * stdDev,
      lower: sma - stdDevMultiplier * stdDev,
    });
  }

  return results;
}




function computeLatestBollingerBand(
  candles: KlineData[],
  period = 20,
  stdDevMultiplier = 2
): BollingerBand | null {
  if (candles.length < period) return null;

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

export function checkBollingerBreak(candles: KlineData[]): BandSignal | null {
  if (candles.length < 21) return null; // need previous candle for re-entry
  const band = computeLatestBollingerBand(candles);
  if (!band) return null;

  const candle = candles[candles.length - 1];
  const prevCandle = candles[candles.length - 2];

  const { close, high, low } = candle;

  // --- Re-entry detection ---
  if (
    prevCandle.close > band.upper && // was above
    close <= band.upper
  ) {
    return { type: "reentry", strength: "strong", candle, band };
  }
  if (
    prevCandle.close < band.lower && // was below
    close >= band.lower
  ) {
    return { type: "reentry", strength: "strong", candle, band };
  }

  // --- Standard checks ---
  if (close < band.lower) {
    return { type: "below", strength: "strong", candle, band };
  }
  if (close > band.upper) {
    return { type: "above", strength: "strong", candle, band };
  }
  if (low < band.lower) {
    return { type: "below", strength: "weak", candle, band };
  }
  if (high > band.upper) {
    return { type: "above", strength: "weak", candle, band };
  }

  return { type: "inside", strength: "none", candle, band };
}



/**
 * Detects if price is breaking out of a range
 */
// export function detectBreakout(
//   currentPrice: number,
//   previousPrice: number,
//   high: number,
//   low: number,
//   atr: number
// ): { isBreakingOut: boolean; direction: 'up' | 'down' | 'none'; strength: number } {
//   const priceChange = ((currentPrice - previousPrice) / previousPrice) * 100;
//   const atrPercent = (atr / currentPrice) * 100;

//   // Minimum price change relative to ATR
//   const minChange = atrPercent * 1.5;

//   if (Math.abs(priceChange) >= minChange) {
//     if (priceChange > 0 && currentPrice >= high) {
//       const strength = Math.min(100, (priceChange / minChange) * 50);
//       return { isBreakingOut: true, direction: 'up', strength };
//     }

//     if (priceChange < 0 && currentPrice <= low) {
//       const strength = Math.min(100, (Math.abs(priceChange) / minChange) * 50);
//       return { isBreakingOut: true, direction: 'down', strength };
//     }
//   }

//   return { isBreakingOut: false, direction: 'none', strength: 0 };
// }
/**
 * Enhanced breakout detection with dynamic parameters
 */
export function detectBreakoutEnhanced(
  currentPrice: number,
  previousPrice: number,
  high: number,
  low: number,
  atr: number,
  baseMultiplier: number = 1.5
): { isBreakingOut: boolean; direction: 'up' | 'down' | 'none'; strength: number } {
  const priceChange = ((currentPrice - previousPrice) / previousPrice) * 100;
  const atrPercent = (atr / currentPrice) * 100;

  // Dynamic multiplier based on volatility
  const dynamicMultiplier = calculateDynamicMultiplier(atrPercent);
  const minChange = atrPercent * baseMultiplier * dynamicMultiplier;

  if (Math.abs(priceChange) >= minChange) {
    if (priceChange > 0 && currentPrice >= high) {
      const strength = Math.min(100, (priceChange / minChange) * 50);
      return { isBreakingOut: true, direction: 'up', strength };
    }

    if (priceChange < 0 && currentPrice <= low) {
      const strength = Math.min(100, (Math.abs(priceChange) / minChange) * 50);
      return { isBreakingOut: true, direction: 'down', strength };
    }
  }

  return { isBreakingOut: false, direction: 'none', strength: 0 };
}

/**
 * Calculates volume spike ratio
 */
export function calculateVolumeSpike(currentVolume: number, volumeHistory: number[]): number {
  // if (volumeHistory.length < TRADING_CONFIG.VOLUME_AVERAGE_PERIOD) return 1;

  const averageVolume = volumeHistory.reduce((sum, vol) => sum + vol, 0) / volumeHistory.length;


  return currentVolume / averageVolume;
}