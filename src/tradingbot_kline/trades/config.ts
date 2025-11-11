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
    X_PERCENT_Multiple: 2,
    MAX_LOST_PER_TRADE_PCT: 3.5,
    MIN_LOST_PER_TRADE_PCT: 0.5,
    SIZE_MULTI: 1, // 100% of the total size
    // ON_TAKE_PROFIT: 0.05,//5%,
    EXCHANGE_FEE: 0.001,
    MAX_POSITION_HOLD: 1000 * 60 * 60, //29 min,
    TIMEOUT_CANDLE_COUNT: 1, //one candle
    MIN_SIZE: 2,//2 usdt
    SL: 1,// 100% of xPercent
    Window_S: 31 //in second
};