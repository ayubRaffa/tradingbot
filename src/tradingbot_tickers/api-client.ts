/**
 * API client for communicating with Bybit exchange
 * Handles both REST API calls and WebSocket connections
 */

import { RestClientV5, WebsocketClient } from 'bybit-api';
import { WS_CONFIG } from './config';
import { TickerData } from './types';

let wsClient: WebsocketClient | null = null;

/**
 * Fetches high-volume symbols from Bybit REST API
 * @param limit Maximum number of symbols to return
 * @param minVolume Minimum 24h volume threshold
 * @returns Array of ticker data for high-volume symbols
 */
export async function getHighVolumeSymbols(limit: number = 30, minVolume: number = 500000): Promise<TickerData[]> {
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
 * Initializes WebSocket connection with event handlers
 * @param eventHandlers Object containing event handler functions
 * @returns WebSocket client instance
 */
export function initializeWebSocket(eventHandlers: { [key: string]: (...args: any[]) => void }): WebsocketClient {
  wsClient = new WebsocketClient(WS_CONFIG);

  // Set up all provided event handlers
  Object.entries(eventHandlers).forEach(([event, handler]) => {

    wsClient?.on(event, handler);
  });

  return wsClient;
}

/**
 * Subscribes to ticker updates for specified symbols
 * @param symbols Array of symbols to subscribe to
 * @returns Boolean indicating success
 */
export function subscribeToSymbols(symbols: string[]): boolean {
  if (!wsClient || !symbols.length) return false;

  try {
    const topics = symbols.map(symbol => `tickers.${symbol}`);
    wsClient.subscribeV5(topics, 'spot');
    console.log(`Subscribed to ${symbols.length} symbols`);
    return true;
  } catch (error) {
    console.error('Subscription error:', (error as Error).message);
    return false;
  }
}

/**
 * Unsubscribes from ticker updates for specified symbols
 * @param symbols Array of symbols to unsubscribe from
 * @returns Boolean indicating success
 */
export function unsubscribeFromSymbols(symbols: string[]): boolean {
  if (!wsClient || !symbols.length) return false;

  try {
    const topics = symbols.map(symbol => `tickers.${symbol}`);
    wsClient.unsubscribeV5(topics, 'spot');
    console.log(`Unsubscribed from ${symbols.length} symbols`);
    return true;
  } catch (error) {
    console.error('Unsubscription error:', (error as Error).message);
    return false;
  }
}

/**
 * Closes the WebSocket connection and cleans up
 */
export function closeWebSocket(): void {
  if (wsClient) {
    wsClient.closeAll();
    wsClient = null;
    console.log('WebSocket connection closed');
  }
}

/**
 * Gets the current WebSocket client instance
 * @returns WebSocket client or null if not connected
 */
export function getWebSocketClient(): WebsocketClient | null {
  return wsClient;
}