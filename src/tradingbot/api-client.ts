import { RestClientV5, WebsocketClient } from 'bybit-api';
import { WS_CONFIG } from './config';
import { TickerData } from './types';

let wsClient: WebsocketClient | null = null;

export async function getHighVolumeSymbols(limit: number = 50, minVolume: number = 500000): Promise<TickerData[]> {
  try {
    const restClient = new RestClientV5();
    const response = await restClient.getTickers({
      category: "linear",
    })
    // console.log("🚀 ~ getHighVolumeSymbols ~ response:", response.result.list.map(e => e.symbol))


    if (response.retCode !== 0) {
      throw new Error(`API Error: ${response.retMsg}`);
    }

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
      .sort((a, b) => b.volume24h - a.volume24h)
      .slice(0, limit);

  } catch (error) {
    console.error('Error fetching symbols:', (error as Error).message);
    return [];
  }
}

export function initializeWebSocket(eventHandlers: { [key: string]: (...args: any[]) => void }): WebsocketClient {
  wsClient = new WebsocketClient(WS_CONFIG);

  Object.entries(eventHandlers).forEach(([event, handler]) => {
    wsClient?.on(event, handler);
  });

  return wsClient;
}

export function subscribeToSymbols(symbols: string[]): boolean {
  if (!wsClient || !symbols.length) return false;

  try {
    const topics = symbols.map(symbol => `tickers.${symbol}`);// todo
    wsClient.subscribeV5(topics, 'linear');
    return true;
  } catch (error) {
    console.error('Subscription error:', (error as Error).message);
    return false;
  }
}

export function closeWebSocket(): void {
  if (wsClient) {
    wsClient.closeAll();
    wsClient = null;
  }
}

export function getWebSocketClient(): WebsocketClient | null {
  return wsClient;
}