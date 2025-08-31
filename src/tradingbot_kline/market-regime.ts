// Create src/market-regime.ts
import { MarketRegime, KlineData, TradingConfig } from './types';
import { calculateSMA, calculateATR } from './indicators';
import { TRADING_CONFIG } from './config';

const regimeHistory: MarketRegime[] = [];
let currentRegime: MarketRegime = { type: 'ranging', strength: 0, volatility: 0, trendStrength: 0 };

/**
 * Detects current market regime based on price action and indicators
 */
export function detectMarketRegime(prices: number[], highs: number[], lows: number[]): MarketRegime {
  if (prices.length < 50) {
    return { type: 'ranging', strength: 0, volatility: 0, trendStrength: 0 };
  }

  // Calculate trend strength using MA slope
  const shortMA = calculateSMA(prices, 20);
  const longMA = calculateSMA(prices, 50);
  const maRatio = shortMA / longMA;
  const trendStrength = Math.min(100, Math.abs(maRatio - 1) * 1000);

  // Calculate volatility using ATR
  const atr = calculateATR(highs, lows, prices, 14);
  const volatility = (atr / prices[prices.length - 1]) * 100;

  // Determine regime type
  let type: 'bull' | 'bear' | 'ranging' = 'ranging';
  if (maRatio > 1.02 && trendStrength > 30) type = 'bull';
  if (maRatio < 0.98 && trendStrength > 30) type = 'bear';

  // For very high volatility, default to ranging to avoid false breakouts
  if (volatility > 5) type = 'ranging';

  currentRegime = {
    type,
    strength: trendStrength,
    volatility,
    trendStrength
  };

  regimeHistory.push(currentRegime);
  if (regimeHistory.length > 100) regimeHistory.shift();

  return currentRegime;
}

/**
 * Adjusts parameters based on market regime
 */
export function getAdaptiveConfig(regime: MarketRegime): Partial<TradingConfig> {
  const base = TRADING_CONFIG;

  switch (regime.type) {
    case 'bull':
      return {
        MIN_CONFIDENCE_SCORE: 60, // Lower threshold in bull markets
        PRICE_BREAKOUT_THRESHOLD: 1.2, // Smaller breakout threshold
        RSI_OVERBOUGHT: 80, // Higher RSI threshold in bull markets
        RISK_PERCENT: 2 // Slightly higher risk in bull markets
      };

    case 'bear':
      return {
        MIN_CONFIDENCE_SCORE: 75, // Higher threshold in bear markets
        PRICE_BREAKOUT_THRESHOLD: 2.0, // Larger breakout threshold
        RSI_OVERSOLD: 20, // Lower RSI threshold in bear markets
        RISK_PERCENT: 1 // Lower risk in bear markets
      };

    case 'ranging':
    default:
      return {
        MIN_CONFIDENCE_SCORE: 30,// 70
        PRICE_BREAKOUT_THRESHOLD: 1.1,//1.5
        VOLUME_SPIKE_THRESHOLD: 3.5, // Higher volume threshold in ranging markets
        RISK_PERCENT: 0.5 // Much lower risk in high volatility
      };
  }
}

/**
 * Gets the current market regime
 */
export function getCurrentRegime(): MarketRegime {
  return currentRegime;
}

/**
 * Gets regime history for analysis
 */
export function getRegimeHistory(): MarketRegime[] {
  return [...regimeHistory];
}