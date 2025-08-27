import {
  RSI, SMA, MACD, BollingerBands, ATR, OBV
} from 'technicalindicators';

export class Indicators {
  static calculateRSI(closes: number[], period: number = 14): number {
    const rsi = RSI.calculate({ values: closes, period })
    // console.log("🚀 ~ Indicators ~ calculateRSI ~ rsi:", rsi)
    return rsi.pop() || 50;
  }

  static calculateSMA(values: number[], period: number = 3): number {
    return SMA.calculate({ period, values }).pop() || 0;
  }

  static calculateOBImbalance(bids: [string, string][], asks: [string, string][]): number {
    // console.log('bids', bids)
    // console.log('asks', asks)
    if (bids.length === 0 && asks.length === 0) return 1
    if (bids.length === 0) return 0.1
    if (asks.length === 0) return 1.9
    const bidsVolume = bids.reduce((sum, bid) => sum + parseFloat(bid[1]), 0);
    const asksVolume = asks.reduce((sum, ask) => sum + parseFloat(ask[1]), 0);
    return bidsVolume / asksVolume;
  }
}

export class EnhancedIndicators {
  // Existing indicators...
  static calculateRSI(closes: number[], period: number = 14): number {
    return RSI.calculate({ values: closes, period }).pop() || 50;
  }

  static calculateSMA(values: number[], period: number = 3): number {
    return SMA.calculate({ period, values }).pop() || 0;
  }

  static calculateOBImbalance(bids: [string, string][], asks: [string, string][]): number {
    const bidsVolume = bids.reduce((sum, bid) => sum + parseFloat(bid[1]), 0);
    const asksVolume = asks.reduce((sum, ask) => sum + parseFloat(ask[1]), 0);
    return bidsVolume / asksVolume;
  }
  //enhanced

  static calculateMACD(closes: number[]): { histogram?: number } {
    const macd = MACD.calculate({
      values: closes,
      fastPeriod: 12,
      slowPeriod: 26,
      signalPeriod: 9,
      SimpleMAOscillator: false,
      SimpleMASignal: false
    });
    return macd.pop()!; // Returns {histogram, signal, MACD}
  }

  static calculateBollingerBands(closes: number[]): { upper: number, lower: number } {
    return BollingerBands.calculate({
      values: closes,
      period: 20,
      stdDev: 2
    }).pop()!;
  }

  static calculateATR(highs: number[], lows: number[], closes: number[]): number {
    return ATR.calculate({
      high: highs,
      low: lows,
      close: closes,
      period: 14
    }).pop()!;
  }

  static calculateOBV(closes: number[], volumes: number[]): number {
    return OBV.calculate({
      close: closes,
      volume: volumes
    }).pop()!;
  }
}