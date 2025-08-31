import { TRADING_CONFIG } from './config';
import { getCurrentRegime } from './market-regime';
import { MarketRegime } from './types';

// export function calculatePositionSize(confidenceScore: number, portfolioSize: number = TRADING_CONFIG.PORTFOLIO_SIZE, riskPercent: number = TRADING_CONFIG.RISK_PERCENT): number {
//   const riskAmount = portfolioSize * (riskPercent / 100);
//   return riskAmount * (confidenceScore / 100);
// }
/**
 * Calculates position size based on confidence and volatility
 */
export function calculatePositionSize(
  confidence: number,
  currentPrice: number,
  atr: number
): number {
  const regime = getCurrentRegime();
  const riskAmount = (TRADING_CONFIG.RISK_PERCENT / 100) * TRADING_CONFIG.PORTFOLIO_SIZE;

  // Adjust risk based on volatility
  const volatilityAdjustment = calculateVolatilityAdjustment(atr, currentPrice);
  const regimeAdjustment = calculateRegimeAdjustment(regime);

  const adjustedRiskAmount = riskAmount * volatilityAdjustment * regimeAdjustment;
  const positionSize = adjustedRiskAmount * (confidence / 100);

  return Math.max(positionSize, 10); // Minimum $10 position
}
/**
 * Calculates volatility adjustment factor
 */
function calculateVolatilityAdjustment(atr: number, currentPrice: number): number {
  const atrPercent = (atr / currentPrice) * 100;

  if (atrPercent > 3) return 0.5;    // Reduce position by 50% in high volatility
  if (atrPercent > 2) return 0.75;   // Reduce position by 25%
  if (atrPercent < 1) return 1.25;   // Increase position by 25% in low volatility

  return 1.0; // No adjustment
}

/**
 * Calculates regime-based adjustment factor
 */
function calculateRegimeAdjustment(regime: MarketRegime): number {
  switch (regime.type) {
    case 'bull': return 1.2;     // Increase position in bull markets
    case 'bear': return 0.6;     // Reduce position in bear markets
    case 'ranging': return 0.8;  // Reduce position in ranging markets
    default: return 1.0;
  }
}

// export function calculateStopLoss(confidenceScore: number, entryPrice: number): number {
//   const stopLossPercent = (100 - confidenceScore) / 2;
//   return entryPrice * (1 - stopLossPercent / 100);
// }
/**
 * Calculates dynamic stop loss based on volatility
 */
export function calculateStopLoss(
  confidence: number,
  entryPrice: number,
  atr: number
): number {
  const baseRiskPercent = 2 - (confidence / 100);
  const atrMultiple = (atr / entryPrice) * 100;

  // Use the larger of the two: percentage-based or ATR-based stop
  const percentageStop = entryPrice * (1 - baseRiskPercent / 100);
  const atrStop = entryPrice - (atr * 1.5);

  return Math.min(percentageStop, atrStop); // More conservative stop
}

// export function calculateTakeProfit(entryPrice: number, priceIncrease: number): number {
//   const targetIncrease = priceIncrease * 1.5;
//   return entryPrice * (1 + targetIncrease / 100);
// }

/**
 * Enhanced take profit calculation
 */
export function calculateTakeProfit(
  entryPrice: number,
  priceChange: number,
  atr: number
): number {
  // Base target on the strength of the breakout and volatility
  const atrMultiple = (atr / entryPrice) * 100;
  const dynamicMultiplier = atrMultiple > 2 ? 1.2 : 2.0;

  return entryPrice * (1 + (priceChange * dynamicMultiplier) / 100);
}
export function calculateRiskRewardRatio(entryPrice: number, stopLoss: number, takeProfit: number): number {
  const risk = entryPrice - stopLoss;
  const reward = takeProfit - entryPrice;
  return reward / risk;
}

/**
 * Validates if trade meets risk criteria
 */
export function validateTrade(
  entryPrice: number,
  stopLoss: number,
  positionSize: number
): boolean {
  const riskPerShare = Math.abs(entryPrice - stopLoss);
  const maxRisk = positionSize * 0.02; // 2% of position

  return riskPerShare * (positionSize / entryPrice) <= maxRisk;
}