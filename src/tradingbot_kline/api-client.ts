/**
 * API client for Bybit Kline data
 */

import { WebsocketClient, RestClientV5 } from 'bybit-api';
import { TRADING_CONFIG, WS_CONFIG } from './config';
import { TickerData } from './types';
import logger from './logger';
import { updateVolumeHistory, volumeHistory } from './kline-processor';
import { sleep } from './utiles';
import { monitoredSymbols, updateMonitoredSymbol } from './main';

let wsClient: WebsocketClient | null = null;

/**
 * Initializes WebSocket connection for Kline data
 */
export function initializeKlineWebSocket(eventHandlers: { [key: string]: (...args: any[]) => void }): WebsocketClient {
  wsClient = new WebsocketClient(WS_CONFIG);

  // Set up event handlers
  Object.entries(eventHandlers).forEach(([event, handler]) => {
    //@ts-ignore
    wsClient?.on(event, handler);
  });

  return wsClient;
}
export async function getHighVolumeSymbols(limit: number = 30): Promise<TickerData[]> {
  const minVolume = TRADING_CONFIG.MINIMUM_VOLUME
  try {
    logger.info(`Fetching symbols with volume > $${minVolume.toLocaleString()}...`);

    const restClient = new RestClientV5();
    const response = await restClient.getTickers({
      category: 'linear',

    });

    if (response.retCode !== 0) {
      throw new Error(`API Error: ${response.retMsg}`);
    }

    // Filter and process symbols based on volume
    const c = response.result.list
      .filter(ticker => {
        const volume = parseFloat(ticker.turnover24h || '0');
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
    return c

  } catch (error) {
    logger.error('Error fetching symbols:', (error as Error).message);
    return [];
  }
}



export async function getVolumesFromClient(symbols: string[]) {
  logger.info(`Fetching volume from client > $${Symbol}...`);

  try {

    for await (const symbol of symbols) {
      const restClient = new RestClientV5();
      const response = await restClient.getKline({
        symbol,
        category: "spot",
        limit: 6,
        interval: TRADING_CONFIG.KLINE_INTERVAL
      })

      if (response.retCode !== 0 || !response.result.list?.length) {
        updateMonitoredSymbol(monitoredSymbols.filter(s => s !== symbol))
        // throw new Error(`API Error: ${response.retMsg}`);
      } else {
        const v = response.result.list.slice(1).map(e => parseInt(e[5]))
        updateVolumeHistory(symbol, v)
      }


      // await sleep(50)
    }

    // symbols.map(async (symbol) => {

    // })


  } catch (error) {
    logger.error("🚀 ~ getVolumeFromClient ~ error:", error)

  }
}

/**
 * Subscribes to Kline updates for symbols
 */
export function subscribeToKlines(symbols: string[]): boolean {
  if (!wsClient || !symbols.length) return false;

  const interval = TRADING_CONFIG.KLINE_INTERVAL

  try {
    const topics = symbols.map(symbol => `kline.${interval}.${symbol}`);
    wsClient.subscribeV5(topics, 'spot');
    logger.info(`Subscribed to ${symbols.length} Kline streams`);
    return true;
  } catch (error) {
    logger.error('Kline subscription error:', (error as Error).message);
    return false;
  }
}

/**
 * Unsubscribes from Kline updates
 */
export function unsubscribeFromKlines(symbols: string[],): boolean {
  if (!wsClient || !symbols.length) return false;
  const interval = TRADING_CONFIG.KLINE_INTERVAL

  try {
    const topics = symbols.map(symbol => `kline.${interval}.${symbol}`);
    wsClient.unsubscribeV5(topics, 'spot');
    logger.info(`Unsubscribed from ${symbols.length} Kline streams`);
    return true;
  } catch (error) {
    logger.error('Kline unsubscription error:', (error as Error).message);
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
    logger.info('WebSocket connection closed');
  }
}

export function getWebSocketClient(): WebsocketClient | null {
  return wsClient;
}