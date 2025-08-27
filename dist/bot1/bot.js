"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.TradingBot = void 0;
const bybit_client_1 = require("../bybit-client");
const strategy_1 = require("./strategy");
class TradingBot {
    constructor() {
        this.bybit = new bybit_client_1.BybitClient();
        this.strategy = new strategy_1.TradingStrategy(this.bybit);
    }
    async start() {
        console.log('🚀 Starting Multi-Crypto Trading Bot...');
        const symbols = await this.bybit.getLiquidPairs();
        const listOfLong = [];
        const listOfShort = [];
        while (true) {
            for (const symbol of symbols) {
                // console.log("🚀 ~ TradingBot ~ start ~ symbol:", symbol)
                try {
                    const signal = await this.strategy.analyzeSymbol(symbol);
                    if (signal.direction === "LONG")
                        listOfLong.push(signal.confidence);
                    if (signal.direction === "SHORT")
                        listOfLong.push(signal.confidence);
                    this.logSignal(signal);
                    if (signal.confidence > 70) {
                        // await this.executeTrade(signal);
                        console.log("execute trade");
                    }
                }
                catch (err) {
                    console.log("🚀 ~ TradingBot ~ start ~ err:", err);
                    console.error(`⚠️ Error on ${symbol}:`, err instanceof Error ? err.message : String(err));
                }
            }
            console.log('listOfLong', listOfLong);
            console.log('listOfShort', listOfShort);
            console.log("end");
            process.exit();
            // await new Promise((resolve) => setTimeout(resolve, 5 * 60 * 1000)); // 5min delay
        }
    }
    logSignal(signal) {
        // if (signal.direction === "NEUTRAL") return
        // Color coding for directions
        const directionColor = {
            LONG: '\x1b[32m', // Green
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
exports.TradingBot = TradingBot;
// Run the bot
new TradingBot().start().catch((err) => { });
//# sourceMappingURL=bot.js.map