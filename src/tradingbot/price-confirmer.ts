/**
 * Price confirmation module
 * Validates volume spikes by checking for subsequent price movement
 */

import { TRADING_CONFIG } from './config';
import { volumeAlerts } from './volume-detector';

// In-memory storage for price history
export const priceHistory = new Map<string, { price: number; timestamp: number }[]>();
const lastProcessedTime = new Map<string, number>();
export const rsiAlerts = new Map<string, number>();
/**
 * Updates price history for a symbol with sampling to reduce data volume
 * @param symbol Trading symbol to update
 * @param price Current price
 * @param timestamp Current timestamp
 */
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
export function checkPriceConfirmation(symbol: string, currentPrice: number, timestamp: number): boolean {
  // ! 
  const alert = volumeAlerts.get(symbol);
  if (!alert || alert.confirmed) return false;

  // Get price history for this symbol
  const history = priceHistory.get(symbol);
  if (!history || history.length < 2) return false;

  // Find the price at the time of the volume spike
  // We look for the closest historical price to the alert timestamp
  let spikeTimePrice: number | null = null;
  let minTimeDiff = Infinity;

  for (const entry of history) {
    const timeDiff = Math.abs(entry.timestamp - alert.timestamp);
    if (timeDiff < minTimeDiff) {
      minTimeDiff = timeDiff;
      spikeTimePrice = entry.price;
    }
  }

  if (!spikeTimePrice) return false;

  // Calculate price increase since volume spike
  const priceIncrease = ((currentPrice - spikeTimePrice) / spikeTimePrice) * 100;

  // Check if price increase meets confirmation threshold
  if (priceIncrease >= TRADING_CONFIG.PRICE_CONFIRMATION_THRESHOLD) {
    // Update alert with confirmation details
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
