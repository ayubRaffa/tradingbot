import { TRADING_CONFIG } from './config';
import { PriceHistoryEntry, VolumeHistoryEntry } from './types';
import { volumeAlerts } from './volume-detector';

// Data storage
export const priceHistory = new Map<string, PriceHistoryEntry[]>();
export const volumeHistory = new Map<string, VolumeHistoryEntry[]>();
// export const currentPrices = new Map<string, number>();
// export const priceChanges24h = new Map<string, number>();



// export function updatePriceHistory(symbol: string, price: number, timestamp: number): void {
//   if (!priceHistory.has(symbol)) {
//     priceHistory.set(symbol, []);
//   }

//   const history = priceHistory.get(symbol) as PriceHistoryEntry[];
//   history.push({ price, timestamp });

//   // Clean old data (keep 30 minutes)
//   const thirtyMinutesAgo = timestamp - (30 * 60 * 1000);
//   const filteredHistory = history.filter(entry => entry.timestamp > thirtyMinutesAgo);
//   priceHistory.set(symbol, filteredHistory);
// }

// export function updateVolumeHistory(symbol: string, volume: number, timestamp: number): void {
//   if (!volumeHistory.has(symbol)) {
//     volumeHistory.set(symbol, []);
//   }

//   const history = volumeHistory.get(symbol) as VolumeHistoryEntry[];
//   history.push({ volume, timestamp });

//   // Clean old data
//   const thirtyMinutesAgo = timestamp - (30 * 60 * 1000);
//   const filteredHistory = history.filter(entry => entry.timestamp > thirtyMinutesAgo);
//   volumeHistory.set(symbol, filteredHistory);
// }

// export function calculatePriceIncrease(symbol: string, currentPrice: number, currentTimestamp: number, timeWindowMs: number): number {
//   const history = priceHistory.get(symbol);
//   if (!history || history.length < 2) return 0;

//   const targetTime = currentTimestamp - timeWindowMs;
//   const pastEntry = history.find(entry => entry.timestamp <= targetTime);

//   if (!pastEntry) return 0;

//   return ((currentPrice - pastEntry.price) / pastEntry.price) * 100;
// }

// export function checkVolumeSpike(symbol: string, currentVolume: number, timestamp: number): number {
//   const history = volumeHistory.get(symbol);
//   if (!history || history.length < 5) return 1;

//   const fiveMinAgo = timestamp - (5 * 60 * 1000);
//   const recentVolume = history.filter(v => v.timestamp > fiveMinAgo);

//   if (recentVolume.length === 0) return 1;

//   const avgVolume = recentVolume.reduce((sum, v) => sum + v.volume, 0) / recentVolume.length;
//   return currentVolume / avgVolume;
// }

export function calculateRSI(prices: number[], period: number = 14): number | null {
  if (!prices || prices.length < period + 1) return null;

  let gains = 0;
  let losses = 0;

  for (let i = 1; i <= period; i++) {
    const difference = prices[i] - prices[i - 1];
    if (difference >= 0) {
      gains += difference;
    } else {
      losses -= difference;
    }
  }

  if (losses === 0) return 100;
  const rs = gains / losses;
  return 100 - (100 / (1 + rs));
}

export function getPriceArray(symbol: string, count: number = 15): number[] | null {
  const history = priceHistory.get(symbol);
  if (!history || history.length < count) return null;

  return history.slice(-count).map(entry => entry.price);
}

