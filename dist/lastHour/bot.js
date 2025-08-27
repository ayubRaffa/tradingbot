"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const bybit_api_1 = require("bybit-api");
const dotenv_1 = __importDefault(require("dotenv"));
const mailer_1 = __importDefault(require("./mailer"));
// Load environment variables from .env file
dotenv_1.default.config();
const tickerStore = new Map();
// Get the configuration from environment variables (with defaults)
const ALERT_THRESHOLD = parseFloat(process.env.ALERT_THRESHOLD || '50'); // Price increase threshold in percentage
const VOLUME_THRESHOLD = parseFloat(process.env.VOLUME_THRESHOLD || '500000'); // Minimum 24h volume in USD
const EMAIL_USER = process.env.EMAIL_USER || '';
const EMAIL_PASS = process.env.EMAIL_PASS || '';
const ALERT_EMAIL = process.env.ALERT_EMAIL || '';
// Function to display log messages using console.log
function logMessage(message) {
    console.log(message); // Output to console
}
function displayTopPerformers() {
    const top = Array.from(tickerStore.values())
        .filter(t => t.volume24h >= VOLUME_THRESHOLD) // Filter by volume
        .filter(t => !isNaN(t.changePct))
        .sort((a, b) => b.changePct - a.changePct)
        .slice(0, 10);
    let content = '📈 Top 10 Performing Coins (Updated):\n\n';
    top.forEach((t, i) => {
        content += `${i + 1}. ${t.symbol} | ${t.changePct.toFixed(2)}% | $${t.lastPrice.toFixed(4)} | Vol: $${t.volume24h.toFixed(2)}\n`;
    });
    if (top.length === 0) {
        content = 'No tokens meet the volume criteria.';
    }
    logMessage(content); // Print the list of top performers to the console
}
function checkForAbnormalIncrease(symbol, latestPrice) {
    const ticker = tickerStore.get(symbol);
    if (!ticker)
        return;
    const { initialPrice, timestamp } = ticker;
    const currentTime = Date.now();
    // Check if it's been 5 minutes since the last check
    if (currentTime - timestamp >= 5 * 60 * 1000) {
        const priceChangePct = ((latestPrice - initialPrice) / initialPrice) * 100;
        if (priceChangePct >= ALERT_THRESHOLD) {
            // Alert the user via email
            logMessage(`⚠️ ALERT: ${symbol} has increased by ${priceChangePct.toFixed(2)}% in the last 5 minutes!`);
            // sendEmailAlert(symbol, priceChangePct);
            (0, mailer_1.default)().then(e => e.send(symbol, priceChangePct));
            // Update the initial price for the next 5-minute window
            tickerStore.set(symbol, {
                ...ticker,
                initialPrice: latestPrice,
                timestamp: currentTime, // Reset the timestamp
            });
        }
    }
}
// Function to send email alert
async function main() {
    const rest = new bybit_api_1.RestClientV5({ testnet: false });
    try {
        // Fetch initial tickers to populate tickerStore
        const res = await rest.getTickers({ category: 'spot' });
        if (res.retCode !== 0) {
            throw new Error(`API Error: ${res.retMsg}`);
        }
        const tickers = res.result.list || [];
        tickers.forEach(t => {
            if (!t.symbol || !t.price24hPcnt || !t.lastPrice || !t.turnover24h)
                return;
            tickerStore.set(t.symbol, {
                symbol: t.symbol,
                lastPrice: parseFloat(t.lastPrice),
                changePct: parseFloat(t.price24hPcnt) * 100,
                volume24h: parseFloat(t.turnover24h),
                timestamp: Date.now(), // Current time when the price is first recorded
                initialPrice: parseFloat(t.lastPrice), // Initial price when we first see the coin
            });
        });
        // Display top performers every 10 seconds
        // setInterval(displayTopPerformers, 10_000);
        // Subscribe to real-time ticker updates
        const ws = new bybit_api_1.WebsocketClient({ market: 'v5', testnet: false });
        ws.subscribeV5(['bookTicker', 'kline'], 'spot');
        ws.on('open', () => {
            logMessage('✅ WebSocket connected.');
            // Subscribe to all spot tickers
        });
        ws.on('response', (response) => {
            console.log('response', response);
        });
        ws.on('update', (msg) => {
            console.log("🚀 ~ main ~ msg:", msg);
            if (msg.topic === 'tickers' && Array.isArray(msg.data)) {
                msg.data.forEach((t) => {
                    if (!t.symbol || !t.price24hPcnt || !t.lastPrice || !t.turnover24h)
                        return;
                    const latestPrice = parseFloat(t.lastPrice);
                    tickerStore.set(t.symbol, {
                        symbol: t.symbol,
                        lastPrice: latestPrice,
                        changePct: parseFloat(t.price24hPcnt) * 100,
                        volume24h: parseFloat(t.turnover24h),
                        timestamp: Date.now(), // Update timestamp
                        initialPrice: tickerStore.has(t.symbol) ? tickerStore.get(t.symbol).initialPrice : latestPrice,
                    });
                    // Check for abnormal price increase after updating price
                    checkForAbnormalIncrease(t.symbol, latestPrice);
                    displayTopPerformers();
                });
            }
        });
        // ws.on('error', (err) => {
        //   logMessage('WebSocket Error:', err);
        // });
    }
    catch (err) {
        logMessage(err);
    }
}
// Start the main function
main();
//# sourceMappingURL=bot.js.map