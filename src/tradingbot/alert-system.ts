import { TRADING_CONFIG } from './config';
import { AlertData } from './types';

const alertCooldown = new Map<string, number>();
const alertHistory: AlertData[] = [];

export function shouldTriggerAlert(symbol: string, priceIncrease: number, volumeSpike: number, rsi: number | null, timestamp: number): boolean {
  const lastAlertTime = alertCooldown.get(symbol) || 0;
  const isCooldownOver = (timestamp - lastAlertTime) > TRADING_CONFIG.ALERT_COOLDOWN_MS;

  return priceIncrease >= TRADING_CONFIG.PRICE_THRESHOLD &&
    volumeSpike >= TRADING_CONFIG.VOLUME_SPIKE_MULTIPLIER &&
    isCooldownOver &&
    (!rsi || rsi < 70);
}

export function generateConfidenceScore(priceIncrease: number, volumeSpike: number, rsi: number | null): number {
  let score = 0;

  // Price momentum (0-40 points)
  score += Math.min(40, priceIncrease * 2);

  // Volume confirmation (0-30 points)
  if (volumeSpike > 2) score += 30;
  else if (volumeSpike > 1.5) score += 20;
  else if (volumeSpike > 1.2) score += 10;

  // RSI not overbought (0-20 points)
  if (rsi && rsi < 70) score += 20;
  else if (rsi && rsi < 80) score += 10;

  return Math.min(100, score);
}

export function triggerAlert(symbol: string, data: Omit<AlertData, 'symbol' | 'timestamp'>): void {
  const timestamp = Date.now();
  alertCooldown.set(symbol, timestamp);
  alertHistory.push({ symbol, timestamp, ...data });

  console.log('\n🚨🚨🚨 TRADING ALERT 🚨🚨🚨');
  console.log('═'.repeat(50));
  console.log(`Symbol: ${symbol}`);
  console.log(`Price: $${data.currentPrice.toFixed(6)}`);
  console.log(`Increase: +${data.priceIncrease.toFixed(2)}% in 3min`);
  console.log(`Volume: ${data.volumeSpike.toFixed(1)}x average`);
  console.log(`RSI: ${data.rsi ? data.rsi.toFixed(1) : 'N/A'}`);
  console.log(`Confidence: ${data.confidenceScore}/100`);
  console.log(`Time: ${new Date(timestamp).toLocaleTimeString()}`);
  console.log('═'.repeat(50));
}

export function getAlertHistory(minutes: number = 60): AlertData[] {
  const timeLimit = Date.now() - (minutes * 60 * 1000);
  return alertHistory.filter(alert => alert.timestamp > timeLimit);
}