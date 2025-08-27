"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.TradingStrategy = void 0;
const indicators_1 = require("./indicators");
const dotenv_1 = __importDefault(require("dotenv"));
dotenv_1.default.config();
const interval = process.env.INTERVAL;
class TradingStrategy {
    constructor(bybit) {
        this.bybit = bybit;
    }
    async analyzeSymbol(symbol) {
        const [fundingRates, oiHistory, orderBook, closes] = await Promise.all([
            this.bybit.getFundingRates(symbol),
            this.bybit.getOpenInterest(symbol, interval === "d" ? "1d" : "5min"),
            this.bybit.getOrderBook(symbol),
            this.bybit.getCandles(symbol, interval === "d" ? "D" : "15"),
        ]);
        // console.log("🚀 ~ TradingStrategy ~ analyzeSymbol ~ fundingRates:", fundingRates)
        // console.log("🚀 ~ TradingStrategy ~ analyzeSymbol ~ oiHistory:", oiHistory)
        // console.log("🚀 ~ TradingStrategy ~ analyzeSymbol ~ closes:", closes)
        // console.log("🚀 ~ TradingStrategy ~ analyzeSymbol ~ orderBook:", orderBook)
        const fundingSMA = indicators_1.Indicators.calculateSMA(fundingRates);
        const oiChange = (oiHistory[oiHistory.length - 1] - oiHistory[oiHistory.length - 2]) /
            oiHistory[oiHistory.length - 2] * 100;
        const obImbalance = indicators_1.Indicators.calculateOBImbalance(orderBook.b, orderBook.a);
        const rsi = closes ? indicators_1.Indicators.calculateRSI(closes.map(e => parseInt(e))) : 50;
        let direction = 'NEUTRAL';
        let confidence = 0;
        // Bullish conditions
        if (fundingSMA > 0 && oiChange > 0 && obImbalance > 1.2 && rsi < 70) {
            // console.log("🚀 ~ TradingStrategy ~ analyzeSymbol ~ fundingSMA:", fundingSMA)
            // console.log("🚀 ~ TradingStrategy ~ analyzeSymbol ~ oiChange:", oiChange)
            // console.log("🚀 ~ TradingStrategy ~ analyzeSymbol ~ obImbalance:", obImbalance)
            // console.log("🚀 ~ TradingStrategy ~ analyzeSymbol ~ rsi:", rsi)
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
exports.TradingStrategy = TradingStrategy;
//# sourceMappingURL=strategy.js.map