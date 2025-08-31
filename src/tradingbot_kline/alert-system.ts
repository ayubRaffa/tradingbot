/**
 * Alert system for Kline breakout detection
 */

import { TRADING_CONFIG } from './config';
import { BreakoutSignal } from './types';
import { calculatePositionSize, calculateStopLoss, calculateTakeProfit } from './risk-manager';

const alertCooldown = new Map<string, number>();
const alertHistory: any[] = [];

/**
 * Triggers a Kline breakout alert
 */
export function triggerKlineAlert(signal: BreakoutSignal, breakoutType: 'volume' | 'price' | 'combined'): void {
  const timestamp = Date.now();

  // Set cooldown
  alertCooldown.set(signal.symbol, timestamp);

  // Calculate position sizing
  const positionSize = calculatePositionSize(signal.confidence);
  const stopLoss = calculateStopLoss(signal.confidence, signal.price);
  const takeProfit = calculateTakeProfit(signal.price, signal.priceChange);

  // Create alert record
  const alert = {
    symbol: signal.symbol,
    timestamp,
    price: signal.price,
    volume: signal.volume,
    volumeRatio: signal.volumeRatio,
    priceChange: signal.priceChange,
    confidence: signal.confidence,
    positionSize,
    stopLoss,
    takeProfit,
    breakoutType
  };

  alertHistory.push(alert);

  // Display alert
  console.log('\n🚀🚀🚀 KLINE BREAKOUT ALERT 🚀🚀🚀');
  console.log('═'.repeat(60));
  console.log(`Symbol: ${signal.symbol}`);
  console.log(`Price: $${signal.price.toFixed(6)}`);
  console.log(`Volume: ${signal.volumeRatio.toFixed(2)}x average`);
  console.log(`Price Change: ${signal.priceChange > 0 ? '+' : ''}${signal.priceChange.toFixed(2)}%`);
  console.log(`Breakout Type: ${breakoutType.toUpperCase()}`);
  console.log(`Confidence: ${signal.confidence.toFixed(0)}/100`);
  console.log(`Position Size: $${positionSize.toFixed(2)}`);
  console.log(`Stop Loss: $${stopLoss.toFixed(6)}`);
  console.log(`Take Profit: $${takeProfit.toFixed(6)}`);
  console.log(`Time: ${new Date(timestamp).toLocaleTimeString()}`);
  console.log('═'.repeat(60));

  if (breakoutType === 'volume') {
    console.log('💡 Volume spike detected - waiting for price confirmation');
  } else {
    console.log('🎯 Breakout confirmed - consider entry');
  }
}

/**
 * Checks if alert should be triggered
 */
export function shouldTriggerAlert(symbol: string, timestamp: number): boolean {
  const lastAlertTime = alertCooldown.get(symbol) || 0;
  return (timestamp - lastAlertTime) > TRADING_CONFIG.ALERT_COOLDOWN_MS;
}

/**
 * Gets alert history
 */
export function getAlertHistory(minutes: number = 60): any[] {
  const timeLimit = Date.now() - (minutes * 60 * 1000);
  return alertHistory.filter(alert => alert.timestamp > timeLimit);
}

/**
 * Cleans up old alerts
 */
export function cleanupAlerts(retentionMs: number = 24 * 60 * 60 * 1000): void {
  const timeLimit = Date.now() - retentionMs;
  let i = 0;

  while (i < alertHistory.length && alertHistory[i].timestamp < timeLimit) {
    i++;
  }

  if (i > 0) {
    alertHistory.splice(0, i);
  }
}