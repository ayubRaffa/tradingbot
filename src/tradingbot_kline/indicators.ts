/**
 * Technical indicators for breakout detection
 */
import { getCurrentRegime } from './market-regime';

import { TRADING_CONFIG } from './config';
import { updateVolumeHistory } from './kline-processor';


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
export function calculateATR(highs: number[], lows: number[], closes: number[], period: number): number {
  if (highs.length < period || lows.length < period || closes.length < period) return 0;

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
export function calculateBollingerBands(prices: number[], period: number, stdDevMultiplier: number = 2) {
  if (prices.length < period) return { upper: 0, middle: 0, lower: 0 };

  const middle = calculateSMA(prices, period);
  const variance = prices.slice(-period).reduce((sum, price) => sum + Math.pow(price - middle, 2), 0) / period;
  const stdDev = Math.sqrt(variance);

  return {
    upper: middle + stdDev * stdDevMultiplier,
    middle,
    lower: middle - stdDev * stdDevMultiplier
  };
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
  console.log("🚀 ~ calculateVolumeSpike ~ currentVolume:", currentVolume)
  // if (volumeHistory.length < TRADING_CONFIG.VOLUME_AVERAGE_PERIOD) return 1;

  const averageVolume = volumeHistory.reduce((sum, vol) => sum + vol, 0) / volumeHistory.length;
  console.log("🚀 ~ calculateVolumeSpike ~ averageVolume:", averageVolume)


  return currentVolume / averageVolume;
}