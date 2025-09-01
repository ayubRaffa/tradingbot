// Create src/historical-data.ts
import axios from 'axios';
import logger from 'tradingbot_kline/logger';
import { KlineData } from 'tradingbot_kline/types';
// import { KlineData } from './types';
// import logger from './logger';

/**
 * Fetches historical kline data from Bybit
 */
export async function fetchHistoricalKlines(
  symbol: string,
  interval: string,
  startTime: number,
  endTime: number,
  limit: number = 1000
): Promise<KlineData[]> {
  try {
    const klines: KlineData[] = [];
    let currentStartTime = startTime;

    while (currentStartTime < endTime) {
      const response = await axios.get('https://api.bybit.com/v5/market/kline', {
        params: {
          category: 'spot',
          symbol,
          interval,
          start: currentStartTime,
          end: Math.min(currentStartTime + (limit * parseInt(interval) * 60 * 1000), endTime),
          limit
        }
      });

      if (response.data.retCode !== 0) {
        throw new Error(`Bybit API error: ${response.data.retMsg}`);
      }

      const klineData = response.data.result.list || [];

      for (const kline of klineData) {
        klines.push({
          symbol,
          interval,
          timestamp: parseInt(kline[0]),
          open: parseFloat(kline[1]),
          high: parseFloat(kline[2]),
          low: parseFloat(kline[3]),
          close: parseFloat(kline[4]),
          volume: parseFloat(kline[5]),
          turnover: parseFloat(kline[6]),
          confirm: true // Historical data is always confirmed
        });
      }

      // Move to the next time period
      if (klineData.length > 0) {
        currentStartTime = parseInt(klineData[klineData.length - 1][0]) + 1;
      } else {
        break; // No more data
      }

      // Avoid rate limiting
      await new Promise(resolve => setTimeout(resolve, 100));
    }

    logger.info(`Fetched ${klines.length} historical klines for ${symbol}`);
    return klines;

  } catch (error) {
    logger.error('Error fetching historical klines', {
      error: error.message,
      symbol,
      interval,
      startTime,
      endTime
    });
    throw error;
  }
}

/**
 * Gets the earliest available timestamp for a symbol
 */
export async function getEarliestAvailableTimestamp(symbol: string): Promise<number> {
  try {
    const response = await axios.get('https://api.bybit.com/v5/market/kline', {
      params: {
        category: 'spot',
        symbol,
        interval: '1',
        limit: 1
      }
    });

    if (response.data.retCode !== 0) {
      throw new Error(`Bybit API error: ${response.data.retMsg}`);
    }

    const klineData = response.data.result.list;
    if (!klineData || klineData.length === 0) {
      return Date.now() - (365 * 24 * 60 * 60 * 1000); // Default to 1 year ago
    }

    return parseInt(klineData[0][0]);
  } catch (error) {
    logger.error('Error getting earliest timestamp', { error: error.message, symbol });
    return Date.now() - (365 * 24 * 60 * 60 * 1000); // Default to 1 year ago
  }
}