/**
 * Risk management module
 * Calculates position sizes, stop losses, and take profits based on confidence scores
 */

import { TRADING_CONFIG } from './config';

/**
 * Calculates appropriate position size based on confidence score
 * @param confidenceScore Confidence score from 0-100
 * @param portfolioSize Total portfolio size
 * @param riskPercent Risk percentage per trade
 * @returns Position size in dollars
 */
// export function calculatePositionSize(
//   confidenceScore: number,
//   portfolioSize: number = TRADING_CONFIG.PORTFOLIO_SIZE,
//   riskPercent: number = TRADING_CONFIG.RISK_PERCENT
// ): number {
//   const riskAmount = portfolioSize * (riskPercent / 100);
//   return riskAmount * (confidenceScore / 100);
// }
export function calculatePositionSize(symbol: string, accountBalance: number, confidence: number, maxPositionSizePercent: number = 50) {

  // 1. Calculate the adjusted dollar risk
  const adjustedDollarRisk = accountBalance * (maxPositionSizePercent * confidence);

  // 2. Calculate risk per unit (absolute value to account for long/short)
  // const riskPerUnit = Math.abs(signalData.entryPrice - signalData.stopLossPrice);

  // 3. Calculate the quantity
  // let quantity = adjustedDollarRisk / riskPerUnit;

  // 4. (CRITICAL) Add logic to round to the correct step size for the symbol!
  // Exchange APIs have lot size filters (e.g., BTC can only be traded in multiples of 0.0001).
  // You MUST implement this rounding using the exchange's API info.
  const quantity = adjustedDollarRisk // roundToLotSize(adjustedDollarRisk, symbol); //todo You need to implement this function

  console.log(`Calculated quantity for ${symbol}: ${quantity}, risking ~$${adjustedDollarRisk.toFixed(2)}`);
  return quantity;
}
/**
 * Calculates stop loss price based on confidence score
 * Higher confidence = tighter stop loss
 * @param confidenceScore Confidence score from 0-100
 * @param entryPrice Entry price for the position
 * @returns Stop loss price
 */
export function calculateStopLoss(confidenceScore: number, entryPrice: number): number {
  const stopLossPercent = (100 - confidenceScore) / 2;
  return entryPrice * (1 - stopLossPercent / 100);
}

/**
 * Calculates take profit price based on entry price and recent momentum
 * @param entryPrice Entry price for the position
 * @param priceIncrease Recent price increase percentage
 * @returns Take profit price
 */
export function calculateTakeProfit(entryPrice: number, priceIncrease: number): number {
  // Aim for 1.5x the initial move, with a minimum target of 5%
  const targetIncrease = Math.max(5, priceIncrease * 1.5);
  return entryPrice * (1 + targetIncrease / 100);
}

/**
 * Calculates risk-reward ratio for a potential trade
 * @param entryPrice Entry price
 * @param stopLoss Stop loss price
 * @param takeProfit Take profit price
 * @returns Risk-reward ratio
 */
export function calculateRiskRewardRatio(entryPrice: number, stopLoss: number, takeProfit: number): number {
  const risk = entryPrice - stopLoss;
  const reward = takeProfit - entryPrice;

  if (risk <= 0) return 0; // Prevent division by zero or negative risk
  return reward / risk;
}


