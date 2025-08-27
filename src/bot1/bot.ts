
import { kill } from 'node:process';
import { BybitClient } from '../bybit-client';
import { TradingStrategy } from './strategy';
import { Signal } from './types';

export class TradingBot {
  private bybit = new BybitClient();
  private strategy = new TradingStrategy(this.bybit);

  async start() {
    console.log('🚀 Starting Multi-Crypto Trading Bot...');
    const symbols = await this.bybit.getLiquidPairs();

    const listOfLong: number[] = []
    const listOfShort: number[] = []

    while (true) {
      for (const symbol of symbols) {
        // console.log("🚀 ~ TradingBot ~ start ~ symbol:", symbol)
        try {
          const signal = await this.strategy.analyzeSymbol(symbol);
          if (signal.direction === "LONG") listOfLong.push(signal.confidence)
          if (signal.direction === "SHORT") listOfLong.push(signal.confidence)
          this.logSignal(signal);
          if (signal.confidence > 70) {
            // await this.executeTrade(signal);
            console.log("execute trade")
          }
        } catch (err) {
          console.log("🚀 ~ TradingBot ~ start ~ err:", err)
          console.error(`⚠️ Error on ${symbol}:`, err instanceof Error ? err.message : String(err));
        }
      }
      console.log('listOfLong', listOfLong)
      console.log('listOfShort', listOfShort)
      console.log("end");

      process.exit()
      // await new Promise((resolve) => setTimeout(resolve, 5 * 60 * 1000)); // 5min delay
    }
  }

  private logSignal(signal: Signal) {
    // if (signal.direction === "NEUTRAL") return
    // Color coding for directions
    const directionColor = {
      LONG: '\x1b[32m',  // Green
      SHORT: '\x1b[31m', // Red
      NEUTRAL: '\x1b[37m' // White
    }[signal.direction];

    console.log(`
      🪙 ${signal.symbol} | 🕒 ${new Date().toLocaleTimeString()}
  📈 Metrics:
      - Funding SMA: ${signal.metrics.fundingSMA.toFixed(6)}
      - OI Change: ${signal.metrics.oiChange.toFixed(2)}%
      - OB Imbalance: ${signal.metrics.obImbalance.toFixed(2)}
      - RSI: ${signal.metrics.rsi.toFixed(2)}
   📊 Signal: ${directionColor}${signal.direction} (\x1b[35m${signal.confidence.toFixed(0)}% \x1b[37m confidence)
    `);
  }


}

// Run the bot
new TradingBot().start().catch((err) => { });