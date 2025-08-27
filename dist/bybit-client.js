"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.BybitClient = void 0;
const bybit_api_1 = require("bybit-api");
const dotenv_1 = __importDefault(require("dotenv"));
dotenv_1.default.config();
class BybitClient {
    constructor() {
        this.client = new bybit_api_1.RestClientV5({
            key: process.env.BYBIT_API_KEY,
            secret: process.env.BYBIT_API_SECRET,
            testnet: process.env.BYBIT_TESTNET === 'true',
        });
    }
    async getLiquidPairs(minDailyVolume = parseFloat(process.env.MIN_DAILY_VOLUME)) {
        const response = await this.client.getTickers({ category: 'linear' });
        // console.log('response.result.list', response.result.list)
        return response.result.list
            .filter((ticker) => ticker.symbol.endsWith('USDT') &&
            parseFloat(ticker.turnover24h) >= minDailyVolume
            && ticker.symbol.match(/^[a-zA-Z]+$/))
            .map((ticker) => ticker.symbol);
    }
    async getOrderBook(symbol) {
        const response = await this.client.getOrderbook({ symbol, limit: 100, category: 'linear' });
        return response.result;
    }
    async getFundingRates(symbol, limit = 100) {
        const response = await this.client.getFundingRateHistory({ symbol, limit, category: 'linear' });
        return response.result.list.map((rate) => parseFloat(rate.fundingRate));
    }
    async getOpenInterest(symbol, intervalTime = '1h', limit = 100) {
        const response = await this.client.getOpenInterest({ symbol, intervalTime, limit, category: "linear" });
        return response.result.list.map((oi) => parseFloat(oi.openInterest));
    }
    async getCandles(symbol, interval = '60', limit = 100) {
        const response = await this.client.getKline({ symbol, interval, limit, category: "linear" });
        // console.log('response.result.list', response.result.list)
        // console.log('response.result.list', response.result.list.map(e => e[4]))
        return response.result.list ? response.result.list.map(e => e[4]) : [];
    }
    async placeOrder(symbol, side, orderType, qty, stopLoss, price) {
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
exports.BybitClient = BybitClient;
//# sourceMappingURL=bybit-client.js.map