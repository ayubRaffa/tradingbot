import { OpenInterestResponseV5, OrderbookResponseV5, RestClientV5 } from 'bybit-api';
import dotenv from 'dotenv';
import { BybitOrderBook } from 'bot1/types';

dotenv.config();

export class BybitClient {
  private client: RestClientV5;

  constructor() {
    this.client = new RestClientV5({
      key: process.env.BYBIT_API_KEY!,
      secret: process.env.BYBIT_API_SECRET!,
      testnet: process.env.BYBIT_TESTNET === 'true',
    });
  }

  async getLiquidPairs(minDailyVolume: number = parseFloat(process.env.MIN_DAILY_VOLUME!)): Promise<string[]> {
    const response = await this.client.getTickers({ category: 'linear' });
    // console.log('response.result.list', response.result.list)
    return response.result.list
      .filter((ticker) =>
        ticker.symbol.endsWith('USDT') &&
        parseFloat(ticker.turnover24h) >= minDailyVolume
        && ticker.symbol.match(/^[a-zA-Z]+$/)
      )
      .map((ticker) => ticker.symbol);
  }

  async getOrderBook(symbol: string): Promise<OrderbookResponseV5> {
    const response = await this.client.getOrderbook({ symbol, limit: 100, category: 'linear' });
    return response.result;
  }

  async getFundingRates(symbol: string, limit: number = 100): Promise<number[]> {
    const response = await this.client.getFundingRateHistory({ symbol, limit, category: 'linear' });
    return response.result.list.map((rate) => parseFloat(rate.fundingRate));
  }

  async getOpenInterest(symbol: string, intervalTime: '5min' | '1h' | '15min' | '1d' = '1h', limit: number = 100): Promise<number[]> {
    const response = await this.client.getOpenInterest({ symbol, intervalTime, limit, category: "linear" });
    return response.result.list.map((oi) => parseFloat(oi.openInterest));
  }

  async getCandles(symbol: string, interval: '5' | '60' | '15' | '240' | 'D' = '60', limit: number = 100): Promise<string[]> {
    const response = await this.client.getKline({ symbol, interval, limit, category: "linear" });
    // console.log('response.result.list', response.result.list)
    // console.log('response.result.list', response.result.list.map(e => e[4]))
    return response.result.list ? response.result.list.map(e => e[4]) : [];
  }

  async placeOrder(
    symbol: string,
    side: 'Buy' | 'Sell',
    orderType: 'Market' | 'Limit',
    qty: string,
    stopLoss?: string,
    price?: string
  ) {
    return this.client.submitOrder({
      symbol,
      side,
      orderType,
      qty,
      stopLoss,
      price,
      category: "spot"
      // timeInForce: 'GoodTillCancel',
    });
  }
}