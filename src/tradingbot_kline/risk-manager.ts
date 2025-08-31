import { TRADING_CONFIG } from './config';

export function calculatePositionSize(confidenceScore: number, portfolioSize: number = TRADING_CONFIG.PORTFOLIO_SIZE, riskPercent: number = TRADING_CONFIG.RISK_PERCENT): number {
  const riskAmount = portfolioSize * (riskPercent / 100);
  return riskAmount * (confidenceScore / 100);
}

export function calculateStopLoss(confidenceScore: number, entryPrice: number): number {
  const stopLossPercent = (100 - confidenceScore) / 2;
  return entryPrice * (1 - stopLossPercent / 100);
}

export function calculateTakeProfit(entryPrice: number, priceIncrease: number): number {
  const targetIncrease = priceIncrease * 1.5;
  return entryPrice * (1 + targetIncrease / 100);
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