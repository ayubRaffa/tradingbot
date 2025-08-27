import { RestClientV5 } from 'bybit-api';
import { MarketContext, PriceHistoryEntry } from './types';

export async function getMarketContext(): Promise<MarketContext | null> {
  try {
    const restClient = new RestClientV5();
    const btcResponse = await restClient.getTickers({
      category: 'spot',
      symbol: 'BTCUSDT'
    });

    const ethResponse = await restClient.getTickers({
      category: 'spot',
      symbol: 'ETHUSDT'
    });

    if (btcResponse.retCode === 0 && ethResponse.retCode === 0) {
      const btcChange = parseFloat(btcResponse.result.list[0].price24hPcnt) * 100;
      const ethChange = parseFloat(ethResponse.result.list[0].price24hPcnt) * 100;

      return {
        btc24hChange: btcChange,
        eth24hChange: ethChange,
        isAltcoinSeason: btcChange < 2 && ethChange < 2,
        marketSentiment: getMarketSentiment(btcChange, ethChange)
      };
    }
  } catch (error) {
    console.error('Error getting market context:', error);
  }

  return null;
}

function getMarketSentiment(btcChange: number, ethChange: number): string {
  const avgChange = (btcChange + ethChange) / 2;

  if (avgChange > 5) return 'very_bullish';
  if (avgChange > 2) return 'bullish';
  if (avgChange > -2) return 'neutral';
  if (avgChange > -5) return 'bearish';
  return 'very_bearish';
}

export function calculateMarketVolatility(priceHistory: PriceHistoryEntry[]): number {
  if (!priceHistory || priceHistory.length < 10) return 0.5;

  const prices = priceHistory.map(entry => entry.price);
  const returns: number[] = [];

  for (let i = 1; i < prices.length; i++) {
    returns.push((prices[i] - prices[i - 1]) / prices[i - 1]);
  }

  const avgReturn = returns.reduce((sum, ret) => sum + ret, 0) / returns.length;
  const variance = returns.reduce((sum, ret) => sum + Math.pow(ret - avgReturn, 2), 0) / returns.length;

  return Math.sqrt(variance);
}