/**
 * Volume detection module
 * Responsible for identifying unusual volume spikes that may precede price movements
 */

import { TRADING_CONFIG } from './config';
import { VolumeSpikeEvent, VolumeAlert } from './types';

// In-memory storage for volume data and alerts
export const volumeAlerts = new Map<string, VolumeAlert>();
export const volumeAverages = new Map<string, number>();
export const volumeHistory = new Map<string, number[]>();

/**
 * Calculates the average volume for a symbol based on historical data
 * @param symbol Trading symbol to calculate average for
 * @param currentVolume Current volume to add to history
 * @returns Calculated average volume
 */
export function calculateVolumeAverage(symbol: string, currentVolume: number): number {
  // Initialize history array if it doesn't exist
  if (!volumeHistory.has(symbol)) {
    volumeHistory.set(symbol, []);
  }

  const history = volumeHistory.get(symbol)!;
  history.push(currentVolume);

  // Keep only the most recent periods to limit memory usage
  if (history.length > TRADING_CONFIG.VOLUME_AVERAGE_PERIOD) {
    history.shift();
  }

  // Calculate average volume
  const sum = history.reduce((total, vol) => total + vol, 0);
  const average = sum / history.length;
  volumeAverages.set(symbol, average);

  return average;
}

/**
 * Checks if a volume spike has occurred for a symbol
 * @param symbol Trading symbol to check
 * @param currentVolume Current volume reading
 * @param timestamp Current timestamp
 * @returns Volume spike event if detected, null otherwise
 */
export function checkVolumeSpike(symbol: string, currentVolume: number, timestamp: number): VolumeSpikeEvent | null {
  // Calculate average volume and ratio
  const averageVolume = calculateVolumeAverage(symbol, currentVolume);
  const volumeRatio = currentVolume / averageVolume;

  // Check if volume exceeds threshold
  if (volumeRatio >= TRADING_CONFIG.VOLUME_SPIKE_THRESHOLD) {
    const spikeEvent: VolumeSpikeEvent = {
      symbol,
      timestamp,
      volume: currentVolume,
      averageVolume,
      volumeRatio,
      priceAtSpike: 0 // Will be set by main processor
    };

    // Check if we should create a new alert (respect cooldown period)
    const existingAlert = volumeAlerts.get(symbol);
    const shouldCreateAlert = !existingAlert ||
      (timestamp - existingAlert.timestamp) > TRADING_CONFIG.ALERT_COOLDOWN_MS;

    if (shouldCreateAlert) {
      volumeAlerts.set(symbol, {
        symbol,
        timestamp,
        volumeRatio,
        confirmed: false
      });

      return spikeEvent;
    }
  }

  return null;
}

/**
 * Cleans up old volume alerts to prevent memory leaks
 * Removes alerts older than twice the time window
 */
export function cleanupVolumeAlerts(): void {
  const now = Date.now();
  const maxAge = TRADING_CONFIG.TIME_WINDOW_MS * 2;

  for (const [symbol, alert] of volumeAlerts.entries()) {
    if (now - alert.timestamp > maxAge) {
      volumeAlerts.delete(symbol);
    }
  }
}

/**
 * Cleans up old volume history data to prevent memory leaks
 * @param retentionMs How long to keep history data in milliseconds
 */
export function cleanupVolumeHistory(retentionMs: number = TRADING_CONFIG.HISTORY_RETENTION_MS): void {
  // Note: This is a simplified implementation
  // In a production system, you might want to implement a more sophisticated
  // cleanup mechanism for the volume history
  console.log('Volume history cleanup would happen here');
  // Implementation note: We're using fixed-size arrays in calculateVolumeAverage
  // so explicit cleanup isn't strictly necessary
}