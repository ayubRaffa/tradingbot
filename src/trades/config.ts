const api =
    process.env.TRADING_MODE === "LIVE"
        ? {
            demoTrading: false,
            key: process.env.BYBIT_LIVE_KEY,
            secret: process.env.BYBIT_LIVE_SECRET,
        }
        : {
            demoTrading: true,
            key: process.env.BYBIT_DEMO_KEY,
            secret: process.env.BYBIT_DEMO_SECRET,
        };

export const WsOptions = {
    key: api.key,
    secret: api.secret,
    demoTrading: api.demoTrading,
    // enable_time_sync: false,
};

export const default_Conf = {
    RISK_CAPITAL: 0.025, // Slightly reduced risk for better drawdown control
    X_MULTIPLIER: 15,
    // TAKE_PROFIT_MULTIPLIER: 15,
    // STOP_LOSS_MULTIPLIER: 15,
    MAX_LOST_PER_TRADE_PCT: 0.075,
    MIN_LOST_PER_TRADE_PCT: 0.01,
    // SIZE_MULTI: 1, // 100% of the total size
    EXCHANGE_FEE: 0.001,
    MAX_POSITION_HOLD: 1000 * 60 * 60 * 5,
    TIMEOUT_CANDLE_COUNT: 3,
    MIN_SIZE: 2,//2 usdt
    MAX_SIZE: 50,// usdt
};