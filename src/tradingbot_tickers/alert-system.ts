/**
 * Alert system for generating and managing trading alerts
 * Handles both volume spike alerts and confirmed trading alerts
 */

import { TRADING_CONFIG } from './config';
import { TradingAlert, VolumeAlert } from './types';
// import { calculatePositionSize, calculateStopLoss, calculateTakeProfit } from './risk-manager';

// In-memory storage for alerts
const alertCooldown = new Map<string, number>();
const alertHistory: TradingAlert[] = [];

/**
 * Generates a confidence score based on multiple factors
 * @param priceIncrease Percentage price increase
 * @param volumeSpike Volume spike ratio
 * @param rsi RSI value (optional)
 * @returns Confidence score between 0-100
 */
export function generateConfidenceScore(priceIncrease: number, volumeSpike: number, rsi: number | null): number {
  let score = 0;

  // Price momentum contributes up to 40 points
  score += Math.min(40, priceIncrease * 2);

  // Volume confirmation contributes up to 30 points
  if (volumeSpike > 2) score += 30;
  else if (volumeSpike > 1.5) score += 20;
  else if (volumeSpike > 1.2) score += 10;

  // RSI not overbought contributes up to 20 points
  if (rsi !== null) {
    if (rsi < 70) score += 20;
    else if (rsi < 80) score += 10;
  }

  // Additional points for stronger signals
  if (priceIncrease > 5) score += 5;
  if (volumeSpike > 3) score += 5;

  return Math.min(100, score);
}

/**
 * Checks if an alert should be triggered for a symbol
 * @param symbol Trading symbol to check
 * @param timestamp Current timestamp
 * @returns Boolean indicating if alert should be triggered
 */
export function shouldTriggerAlert(symbol: string, timestamp: number): boolean {
  const lastAlertTime = alertCooldown.get(symbol) || 0;
  return (timestamp - lastAlertTime) > TRADING_CONFIG.ALERT_COOLDOWN_MS;
}

/**
 * Triggers a volume spike alert (first stage detection)
 * @param symbol Trading symbol
 * @param volumeRatio Volume spike ratio
 * @param currentPrice Current price
 * @param timestamp Alert timestamp
 */
export function triggerVolumeAlert(symbol: string, volumeRatio: number, currentPrice: number, timestamp: number): void {
  console.log(`\n📢 VOLUME SPIKE DETECTED: ${symbol}`);
  console.log(`   Volume: ${volumeRatio.toFixed(2)}x average`);
  console.log(`   Price: $${currentPrice.toFixed(6)}`);
  console.log(`   Time: ${new Date(timestamp).toLocaleTimeString()}`);
  console.log('   Monitoring for price confirmation...');
}

/**
 * Triggers a full trading alert after price confirmation
 * @param symbol Trading symbol
 * @param alertData Alert data including price and volume information
 */
// export function triggerTradingAlert(symbol: string, alertData: Omit<TradingAlert, 'symbol' | 'timestamp'>): void {
//   const timestamp = Date.now();

//   // Set alert cooldown
//   alertCooldown.set(symbol, timestamp);

//   // Add to alert history
//   const fullAlert: TradingAlert = {
//     symbol,
//     timestamp,
//     ...alertData
//   };
//   alertHistory.push(fullAlert);

//   // Display alert information
//   console.log('\n🚨🚨🚨 VOLUME-CONFIRMED TRADING ALERT 🚨🚨🚨');
//   console.log('═'.repeat(60));
//   console.log(`Symbol: ${symbol}`);
//   console.log(`Price: $${alertData.currentPrice.toFixed(6)}`);
//   console.log(`Volume Spike: ${alertData.volumeSpike.toFixed(2)}x average`);
//   console.log(`Price Increase: +${alertData.priceIncrease.toFixed(2)}%`);
//   console.log(`RSI: ${alertData.rsi !== null ? alertData.rsi.toFixed(1) : 'N/A'}`);
//   console.log(`Confidence: ${alertData.confidenceScore}/100`);
//   console.log(`Position Size: $${alertData.positionSize.toFixed(2)}`);
//   console.log(`Stop Loss: $${alertData.stopLoss.toFixed(6)}`);
//   console.log(`Take Profit: $${alertData.takeProfit.toFixed(6)}`);
//   console.log(`Time: ${new Date(timestamp).toLocaleTimeString()}`);
//   console.log('═'.repeat(60));
//   console.log('⚠️  Volume spike detected first, then price confirmed!');
// }
// Enhance the trading alert to include RSI condition
export function triggerTradingAlert(symbol: string, alertData: Omit<TradingAlert, 'symbol' | 'timestamp'>): void {
  const timestamp = Date.now();

  // Set alert cooldown
  alertCooldown.set(symbol, timestamp);

  // Add RSI condition if applicable
  let rsiCondition: 'overbought' | 'oversold' | 'neutral' | undefined = 'neutral';
  if (alertData.rsi !== null) {
    if (alertData.rsi > TRADING_CONFIG.RSI_OVERBOUGHT) {
      rsiCondition = 'overbought';
    } else if (alertData.rsi < TRADING_CONFIG.RSI_OVERSOLD) {
      rsiCondition = 'oversold';
    }
  }

  // Add to alert history
  const fullAlert: TradingAlert = {
    symbol,
    timestamp,
    rsiCondition,
    ...alertData
  };
  alertHistory.push(fullAlert);

  // Display alert information
  console.log('\n🚨🚨🚨 VOLUME-CONFIRMED TRADING ALERT 🚨🚨🚨');
  console.log('═'.repeat(60));
  console.log(`Symbol: ${symbol}`);
  console.log(`Price: $${alertData.currentPrice.toFixed(6)}`);
  console.log(`Volume Spike: ${alertData.volumeSpike.toFixed(2)}x average`);
  console.log(`Price Increase: +${alertData.priceIncrease.toFixed(2)}%`);
  console.log(`RSI: ${alertData.rsi !== null ? alertData.rsi.toFixed(1) : 'N/A'}`);

  // Add RSI condition note
  if (rsiCondition && rsiCondition !== 'neutral') {
    const rsiColor = rsiCondition === 'overbought' ? '\x1b[33m' : '\x1b[36m';
    const resetColor = '\x1b[0m';
    console.log(`RSI Condition: ${rsiColor}${rsiCondition.toUpperCase()}${resetColor}`);
  }

  console.log(`Confidence: ${alertData.confidenceScore}/100`);
  console.log(`Position Size: $${alertData.positionSize.toFixed(2)}`);
  console.log(`Stop Loss: $${alertData.stopLoss.toFixed(6)}`);
  console.log(`Take Profit: $${alertData.takeProfit.toFixed(6)}`);
  console.log(`Time: ${new Date(timestamp).toLocaleTimeString()}`);
  console.log('═'.repeat(60));
  console.log('⚠️  Volume spike detected first, then price confirmed!');

  // Add RSI-specific advice
  if (rsiCondition === 'overbought') {
    console.log('💡 RSI indicates overbought conditions - consider smaller position or tighter stop-loss');
  } else if (rsiCondition === 'oversold') {
    console.log('💡 RSI indicates oversold conditions - potential for stronger momentum');
  }
}

/**
 * Gets alert history for a specific time period
 * @param minutes Number of minutes to look back
 * @returns Array of alerts within the specified timeframe
 */
export function getAlertHistory(minutes: number = 60): TradingAlert[] {
  const timeLimit = Date.now() - (minutes * 60 * 1000);
  return alertHistory.filter(alert => alert.timestamp > timeLimit);
}

/**
 * Cleans up old alerts from history
 * @param retentionMs Retention period in milliseconds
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

// Add RSI alert function
export function triggerRSIAlert(
  symbol: string,
  rsiValue: number,
  condition: 'overbought' | 'oversold',
  currentPrice: number,
  timestamp: number
): void {
  console.log('\n⚠️⚠️⚠️ RSI CONDITION ALERT ⚠️⚠️⚠️');
  console.log('═'.repeat(50));
  console.log(`Symbol: ${symbol}`);
  console.log(`RSI: ${rsiValue.toFixed(2)} (${condition.toUpperCase()})`);
  console.log(`Price: $${currentPrice.toFixed(6)}`);
  console.log(`Time: ${new Date(timestamp).toLocaleTimeString()}`);
  console.log('═'.repeat(50));

  if (condition === 'overbought') {
    console.log('💡 Consider taking profits or tightening stop-loss');
  } else {
    console.log('💡 Potential buying opportunity if other factors align');
  }
}