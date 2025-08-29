/**
 * Historical data fetching functions
 */

import { RestClientV5 } from 'bybit-api';
import { Kline } from './types';

const restClient = new RestClientV5();

/**
 * Fetches historical kline data for a symbol
 */
export async function fetchKlineData(
  symbol: string,
  interval: "1" | "5" | "15" | "60" | "240" | "D" | "W",
  startTime: number,
  endTime: number,
  limit: number = 1000
): Promise<Kline[]> {
  try {
    const response = await restClient.getKline({
      category: 'spot',
      symbol,
      interval,
      start: startTime,
      end: endTime,
      limit
    });

    if (response.retCode !== 0) {
      throw new Error(`API Error: ${response.retMsg}`);
    }

    return response.result.list.map((item: any[]) => ({
      timestamp: parseInt(item[0]),
      open: parseFloat(item[1]),
      high: parseFloat(item[2]),
      low: parseFloat(item[3]),
      close: parseFloat(item[4]),
      volume: parseFloat(item[5]),
      turnover: parseFloat(item[6])
    }));
  } catch (error) {
    console.error(`Error fetching data for ${symbol}:`, error);
    return [];
  }
}

/**
 * Fetches historical data for multiple symbols
 */
export async function fetchMultipleSymbolsData(
  symbols: string[],
  interval: "1" | "5" | "15" | "60" | "240" | "D" | "W",
  startTime: number,
  endTime: number
): Promise<Map<string, Kline[]>> {
  const data = new Map<string, Kline[]>();

  for (const symbol of symbols) {
    console.log(`Fetching data for ${symbol}...`);
    const klineData = await fetchKlineData(symbol, interval, startTime, endTime);
    data.set(symbol, klineData);
    // Add delay to avoid rate limiting
    await new Promise(resolve => setTimeout(resolve, 200));
  }

  return data;
}