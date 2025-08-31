/**
 * API client for Bybit Kline data
 */

import { WebsocketClient, RestClientV5 } from 'bybit-api';
import { TRADING_CONFIG, WS_CONFIG } from './config';
import { TickerData } from './types';

let wsClient: WebsocketClient | null = null;

/**
 * Initializes WebSocket connection for Kline data
 */
export function initializeKlineWebSocket(eventHandlers: { [key: string]: (...args: any[]) => void }): WebsocketClient {
  wsClient = new WebsocketClient(WS_CONFIG);

  // Set up event handlers
  Object.entries(eventHandlers).forEach(([event, handler]) => {
    wsClient?.on(event, handler);
  });

  return wsClient;
}
export async function getHighVolumeSymbols(limit: number = 30): Promise<TickerData[]> {
  const minVolume = TRADING_CONFIG.MINIMUM_VOLUME
  try {
    console.log(`Fetching symbols with volume > $${minVolume.toLocaleString()}...`);

    const restClient = new RestClientV5();
    const response = await restClient.getTickers({
      category: 'spot',
    });

    if (response.retCode !== 0) {
      throw new Error(`API Error: ${response.retMsg}`);
    }

    // Filter and process symbols based on volume
    return response.result.list
      .filter(ticker => {
        const volume = parseFloat(ticker.volume24h || '0');
        return volume >= minVolume && ticker.lastPrice && ticker.price24hPcnt;
      })
      .map(ticker => ({
        symbol: ticker.symbol,
        lastPrice: parseFloat(ticker.lastPrice),
        priceChange24h: parseFloat(ticker.price24hPcnt) * 100,
        volume24h: parseFloat(ticker.volume24h),
        turnover24h: parseFloat(ticker.turnover24h || '0')
      }))
      .sort((a, b) => b.volume24h - a.volume24h) // Sort by volume descending
      .slice(0, limit);

  } catch (error) {
    console.error('Error fetching symbols:', (error as Error).message);
    return [];
  }
}
/**
 * Subscribes to Kline updates for symbols
 */
export function subscribeToKlines(symbols: string[], interval: string = '5'): boolean {
  if (!wsClient || !symbols.length) return false;

  try {
    const topics = symbols.map(symbol => `kline.${interval}.${symbol}`);
    wsClient.subscribeV5(topics, 'spot');
    console.log(`Subscribed to ${symbols.length} Kline streams`);
    return true;
  } catch (error) {
    console.error('Kline subscription error:', (error as Error).message);
    return false;
  }
}

/**
 * Unsubscribes from Kline updates
 */
export function unsubscribeFromKlines(symbols: string[], interval: string = '5'): boolean {
  if (!wsClient || !symbols.length) return false;

  try {
    const topics = symbols.map(symbol => `kline.${interval}.${symbol}`);
    wsClient.unsubscribeV5(topics, 'spot');
    console.log(`Unsubscribed from ${symbols.length} Kline streams`);
    return true;
  } catch (error) {
    console.error('Kline unsubscription error:', (error as Error).message);
    return false;
  }
}

/**
 * Closes WebSocket connection
 */
export function closeWebSocket(): void {
  if (wsClient) {
    wsClient.closeAll();
    wsClient = null;
    console.log('WebSocket connection closed');
  }
}

export function getWebSocketClient(): WebsocketClient | null {
  return wsClient;
}