/**
 * Price confirmation module
 * Validates volume spikes by checking for subsequent price movement
 */

import { TRADING_CONFIG } from './config';
import { priceHistory } from './data-processor';
import { volumeAlerts } from './volume-detector';

const pricesAfterSpike: Record<string, number[]> = null

// In-memory storage for price history
// export const priceHistory = new Map<string, { price: number; timestamp: number }[]>();
const lastProcessedTime = new Map<string, number>();
export const rsiAlerts = new Map<string, number>();
/**
 * Updates price history for a symbol with sampling to reduce data volume
 * @param symbol Trading symbol to update
 * @param price Current price
 * @param timestamp Current timestamp
 */
// Enhanced price baseline calculation
function getPriceBaseline(symbol: string, spikeTimestamp: number, windowMs: number = 2000): number {
  const history = priceHistory.get(symbol);
  if (!history) return 0;

  // Find prices within the window around spike time
  const windowStart = spikeTimestamp - windowMs;
  const windowEnd = spikeTimestamp + windowMs;

  const relevantPrices = history.filter(entry =>
    entry.timestamp >= windowStart && entry.timestamp <= windowEnd
  );

  if (relevantPrices.length === 0) return 0;

  // Use average price in the window to smooth out brief fluctuations
  const sum = relevantPrices.reduce((total, entry) => total + entry.price, 0);
  return sum / relevantPrices.length;
}
// function updatePriceHistory
export function updatePriceHistory(symbol: string, price: number, timestamp: number): void {
  // Implement sampling - only process at specified intervals
  const lastProcessed = lastProcessedTime.get(symbol) || 0;
  if (timestamp - lastProcessed < TRADING_CONFIG.PRICE_SAMPLE_INTERVAL) {
    return;
  }
  lastProcessedTime.set(symbol, timestamp);

  // Initialize history array if it doesn't exist
  if (!priceHistory.has(symbol)) {
    priceHistory.set(symbol, []);
  }

  const history = priceHistory.get(symbol)!;
  history.push({ price, timestamp });

  // Clean up old data to prevent memory issues
  const retentionTime = timestamp - TRADING_CONFIG.HISTORY_RETENTION_MS;
  let i = 0;
  while (i < history.length && history[i].timestamp < retentionTime) {
    i++;
  }
  if (i > 0) {
    priceHistory.set(symbol, history.slice(i));
  }
}

/**
 * Checks if price has confirmed a volume spike by moving in the expected direction
 * @param symbol Trading symbol to check
 * @param currentPrice Current price
 * @param timestamp Current timestamp
 * @returns Boolean indicating if price has confirmed the volume spike
 */
// Enhanced checkPriceConfirmation function
export function checkPriceBullishConfirmation(symbol: string, currentPrice: number, timestamp: number): boolean {
  const alert = volumeAlerts.get(symbol);
  if (!alert || alert.confirmed) return false;

  // Use a time window around the spike for baseline price
  const baselinePrice = getPriceBaseline(symbol, alert.timestamp, 5000);
  if (baselinePrice === 0) return false;

  // Calculate price increase from baseline
  const priceIncrease = ((currentPrice - baselinePrice) / baselinePrice) * 100;

  // Check if we're within the confirmation time window
  const timeSinceSpike = timestamp - alert.timestamp;
  const isWithinTimeWindow = timeSinceSpike <= TRADING_CONFIG.TIME_WINDOW_MS;

  if (priceIncrease >= TRADING_CONFIG.PRICE_CONFIRMATION_THRESHOLD && isWithinTimeWindow) {
    alert.confirmed = true;
    alert.confirmationTime = timestamp;
    alert.priceIncrease = priceIncrease;
    volumeAlerts.set(symbol, alert);

    return true;
  }

  return false;
}

/**
 * Calculates RSI (Relative Strength Index) for a symbol
 * @param prices Array of historical prices
 * @param period RSI period (typically 14)
 * @returns RSI value or null if insufficient data
 */

/**
 * Checks RSI conditions and generates alerts if needed
 * @param symbol Trading symbol to check
 * @param rsi RSI value
 * @param currentPrice Current price
 * @param timestamp Current timestamp
 * @returns RSI condition if alert should be triggered, null otherwise
 */



export function checkRSICondition(
  symbol: string,
  rsi: number,
  currentPrice: number,
  timestamp: number
): 'overbought' | 'oversold' | null {
  if (!TRADING_CONFIG.RSI_ALERT_ENABLED) return null;

  const lastAlertTime = rsiAlerts.get(symbol) || 0;
  const isCooldownOver = (timestamp - lastAlertTime) > TRADING_CONFIG.RSI_ALERT_COOLDOWN_MS;

  if (!isCooldownOver) return null;

  if (rsi > TRADING_CONFIG.RSI_OVERBOUGHT) {
    rsiAlerts.set(symbol, timestamp);
    return 'overbought';
  }

  if (rsi < TRADING_CONFIG.RSI_OVERSOLD) {
    rsiAlerts.set(symbol, timestamp);
    return 'oversold';
  }

  return null;
}

/**
 * Cleans up old RSI alerts
 */
export function cleanupRSIAlerts(): void {
  const now = Date.now();
  const maxAge = TRADING_CONFIG.RSI_ALERT_COOLDOWN_MS * 2;

  for (const [symbol, alertTime] of rsiAlerts.entries()) {
    if (now - alertTime > maxAge) {
      rsiAlerts.delete(symbol);
    }
  }
}
// export function calculateRSI(prices: number[], period: number = 14): number | null {
//   if (!prices || prices.length < period + 1) return null;

//   let gains = 0;
//   let losses = 0;

//   // Calculate average gains and losses
//   for (let i = 1; i <= period; i++) {
//     const difference = prices[i] - prices[i - 1];
//     if (difference >= 0) {
//       gains += difference;
//     } else {
//       losses -= difference;
//     }
//   }

//   // Handle edge case where there are no losses
//   if (losses === 0) return 100;

//   // Calculate RS and RSI
//   const rs = gains / losses;
//   return 100 - (100 / (1 + rs));
// }
