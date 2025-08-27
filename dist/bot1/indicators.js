"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.EnhancedIndicators = exports.Indicators = void 0;
const technicalindicators_1 = require("technicalindicators");
class Indicators {
    static calculateRSI(closes, period = 14) {
        const rsi = technicalindicators_1.RSI.calculate({ values: closes, period });
        // console.log("🚀 ~ Indicators ~ calculateRSI ~ rsi:", rsi)
        return rsi.pop() || 50;
    }
    static calculateSMA(values, period = 3) {
        return technicalindicators_1.SMA.calculate({ period, values }).pop() || 0;
    }
    static calculateOBImbalance(bids, asks) {
        // console.log('bids', bids)
        // console.log('asks', asks)
        if (bids.length === 0 && asks.length === 0)
            return 1;
        if (bids.length === 0)
            return 0.1;
        if (asks.length === 0)
            return 1.9;
        const bidsVolume = bids.reduce((sum, bid) => sum + parseFloat(bid[1]), 0);
        const asksVolume = asks.reduce((sum, ask) => sum + parseFloat(ask[1]), 0);
        return bidsVolume / asksVolume;
    }
}
exports.Indicators = Indicators;
class EnhancedIndicators {
    // Existing indicators...
    static calculateRSI(closes, period = 14) {
        return technicalindicators_1.RSI.calculate({ values: closes, period }).pop() || 50;
    }
    static calculateSMA(values, period = 3) {
        return technicalindicators_1.SMA.calculate({ period, values }).pop() || 0;
    }
    static calculateOBImbalance(bids, asks) {
        const bidsVolume = bids.reduce((sum, bid) => sum + parseFloat(bid[1]), 0);
        const asksVolume = asks.reduce((sum, ask) => sum + parseFloat(ask[1]), 0);
        return bidsVolume / asksVolume;
    }
    //enhanced
    static calculateMACD(closes) {
        const macd = technicalindicators_1.MACD.calculate({
            values: closes,
            fastPeriod: 12,
            slowPeriod: 26,
            signalPeriod: 9,
            SimpleMAOscillator: false,
            SimpleMASignal: false
        });
        return macd.pop(); // Returns {histogram, signal, MACD}
    }
    static calculateBollingerBands(closes) {
        return technicalindicators_1.BollingerBands.calculate({
            values: closes,
            period: 20,
            stdDev: 2
        }).pop();
    }
    static calculateATR(highs, lows, closes) {
        return technicalindicators_1.ATR.calculate({
            high: highs,
            low: lows,
            close: closes,
            period: 14
        }).pop();
    }
    static calculateOBV(closes, volumes) {
        return technicalindicators_1.OBV.calculate({
            close: closes,
            volume: volumes
        }).pop();
    }
}
exports.EnhancedIndicators = EnhancedIndicators;
//# sourceMappingURL=indicators.js.map