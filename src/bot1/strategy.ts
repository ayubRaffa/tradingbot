
import { BybitClient } from './bybit-client';
import { Indicators, EnhancedIndicators } from './indicators';
import { Signal } from './types';
import dotenv from 'dotenv';

dotenv.config();
const interval = process.env.INTERVAL

export class TradingStrategy {
  constructor(private bybit: BybitClient) { }

  async analyzeSymbol(symbol: string): Promise<Signal> {
    const [fundingRates, oiHistory, orderBook, closes] = await Promise.all([
      this.bybit.getFundingRates(symbol),
      this.bybit.getOpenInterest(symbol, interval === "d" ? "1d" : "5min"),
      this.bybit.getOrderBook(symbol),
      this.bybit.getCandles(symbol, interval === "d" ? "D" : "15"),
    ]);

    const fundingSMA = Indicators.calculateSMA(fundingRates);
    const oiChange = (oiHistory[oiHistory.length - 1] - oiHistory[oiHistory.length - 2]) /
      oiHistory[oiHistory.length - 2] * 100;
    const obImbalance = Indicators.calculateOBImbalance(orderBook.b, orderBook.a);
    const rsi = closes ? Indicators.calculateRSI(closes.map(e => parseInt(e))) : 50

    let direction: 'LONG' | 'SHORT' | 'NEUTRAL' = 'NEUTRAL';
    let confidence = 0;

    // Bullish conditions
    if (fundingSMA > 0 && oiChange > 0 && obImbalance > 1.2 && rsi < 70) {
      direction = 'LONG';
      confidence = (fundingSMA * 30 + oiChange * 20 + obImbalance * 20 + (70 - rsi) * 30) / 100;
    }
    // Bearish conditions
    else if (fundingSMA < 0 && oiChange < 0 && obImbalance < 0.8 && rsi > 30) {
      direction = 'SHORT';
      confidence = (Math.abs(fundingSMA) * 30 + Math.abs(oiChange) * 20 + (1 - obImbalance) * 20 + (rsi - 30) * 30) / 100;
    }

    return {
      symbol,
      direction,
      confidence,
      metrics: { fundingSMA, oiChange, obImbalance, rsi },
    };
  }
}