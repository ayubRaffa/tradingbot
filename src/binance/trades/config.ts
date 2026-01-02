const api =
    process.env.TRADING_MODE === "LIVE"
        ? {
            demoTrading: false,
            api_key: process.env.BYBIT_LIVE_KEY,
            api_secret: process.env.BYBIT_LIVE_SECRET,
        }
        : {
            demoTrading: true,
            api_key: process.env.BYBIT_DEMO_KEY,
            api_secret: process.env.BYBIT_DEMO_SECRET,
        };

export const WsOptions = {
    api_key: api.api_key,
    api_secret: api.api_secret,
    demoTrading: api.demoTrading,
    // enable_time_sync: false,
};

export const default_Conf = {
    RISK_CAPITAL: 0.025, // Slightly reduced risk for better drawdown control
    ATR_MULTIPLIER: 15,
    X_DIVIDER: 1.2,
    MAX_LOST_PER_TRADE_PCT: 0.1,
    MIN_LOST_PER_TRADE_PCT: 0.01,
    EXCHANGE_FEE: 0.001,
    MAX_POSITION_HOLD: 1000 * 60 * 60 * 5,
    TIMEOUT_CANDLE_COUNT: 3,
    MIN_SIZE: 2,//2 usdt
    MAX_SIZE: 100,// usdt
};