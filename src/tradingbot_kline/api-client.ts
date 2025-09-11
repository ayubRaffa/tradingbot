/**
 * API client for Bybit Kline data
 */

import { WebsocketClient, RestClientV5 } from 'bybit-api';
import { TRADING_CONFIG, WS_CONFIG } from './config';
import { KlineData, TickerData } from './types';
import logger from './logger';
// import { updateVolumeHistory } from './kline-processor';
import { monitoredSymbols, updateMonitoredSymbol } from './main';
import { updateKlinesHistory } from './kline-processor';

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
export async function getHighVolumeSymbols(limit): Promise<TickerData[]> {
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
    const symbolData = response.result.list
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


    updateMonitoredSymbol(symbolData.map(e => e.symbol))


  } catch (error) {
    logger.error('Error fetching symbols:', (error as Error).message);
    return [];
  }
}



export async function fetchPrevVols(symbols: string[]) {
  logger.info(`Fetching volume from client > $${Symbol}...`);

  try {

    for await (const symbol of symbols) {
      const restClient = new RestClientV5();
      const response = await restClient.getKline({
        symbol,
        category: "spot",
        limit: 15,
        interval: TRADING_CONFIG.KLINE_INTERVAL
      })

      // const includeNuls = response.result.list.slice(1).find(e => e[5] === "0")


      if (response.retCode !== 0
        || !response.result.list.length
        || response.result.list.filter(k => k[5] == '0').length > response.result.list.length / 2) {
        console.log('symbol', symbol)
        updateMonitoredSymbol(monitoredSymbols.filter(s => s !== symbol))
        // throw new Error(`API Error: ${response.retMsg}`);
      } else {

        // console.log('symbol', symbol)
        updateKlinesHistory(symbol,
          response.result.list.map(k => {
            return {
              symbol,
              interval: TRADING_CONFIG.KLINE_INTERVAL,
              timestamp: parseFloat(k[0]),
              open: parseFloat(k[1]),
              high: parseFloat(k[2]),
              low: parseFloat(k[3]),
              close: parseFloat(k[4]),
              volume: parseFloat(k[5]),
              turnover: parseFloat(k[6]),
              confirm: true,
            }
          })
        )

      }

      // await sleep(50)
    }

    // symbols.map(async (symbol) => {

    // })


  } catch (error) {
    logger.error("🚀 ~ getVolumeFromClient ~ error:", error)

  }
}

export function subscribeToTickers(symbols: string[]): boolean {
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
export function unsubscribeFromKlines(symbols: string[] | "all",): boolean {
  if (!wsClient) return false;
  if (symbols === "all") {
    wsClient.unsubscribeV5(monitoredSymbols, 'spot');
    return true
  }

  const interval = TRADING_CONFIG.KLINE_INTERVAL

  try {
    const topics = (symbols as string[]).map(symbol => `kline.${interval}.${symbol}`);
    // wsClient.unsubscribeV5(topics, 'spot');

    // logger.info(`Unsubscribed from ${symbols.length} Kline streams`);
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

export function subscribeToOrderBook(symbols: string[]) {
  if (!wsClient) return false;
  const interval = TRADING_CONFIG.ORDERBOOK_INTERVAL

  try {
    const topics = symbols.map(symbol => `orderbook.${interval}.${symbol}`);

    wsClient.subscribeV5(topics, 'spot');
    logger.info(`Subscribed to symbols orderbook.${interval} stream`);
    return true;
  } catch (error) {
    logger.error('Kline subscription error:', (error as Error).message);
    return false;
  }
}
export function unsubscribeToOrderBook(symbol: string) {
  if (!wsClient) return false;
  const interval = TRADING_CONFIG.ORDERBOOK_INTERVAL

  try {

    wsClient.unsubscribeV5(`orderbook.${interval}.${symbol}`, 'spot');
    logger.info(` ${symbol} unSubscribed from  orderbook.50 stream`);
    return true;
  } catch (error) {
    logger.error('Kline unsubscription error:', (error as Error).message);
    return false;
  }
}
export function subscribeToPublicTrade(symbol: string) {
  if (!wsClient) return false;

  try {

    wsClient.subscribeV5(`publicTrade.${symbol}`, 'spot');
    logger.info(`Subscribed to ${symbol} PublicTrade.50 stream`);
    return true;
  } catch (error) {
    logger.error('Kline subscription error:', (error as Error).message);
    return false;
  }
}
export function unsubscribeToPublicTrade(symbol: string) {
  if (!wsClient) return false;

  try {

    wsClient.unsubscribeV5(`orderbook.50.${symbol}`, 'spot');
    logger.info(` ${symbol} unSubscribed from  orderbook.50 stream`);
    return true;
  } catch (error) {
    logger.error('Kline unsubscription error:', (error as Error).message);
    return false;
  }
}