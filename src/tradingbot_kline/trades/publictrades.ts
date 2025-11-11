
import { subscribeToPublicTrade, unsubscribeFromPublicTrade } from "../api-client";
import { calculateEMA } from "../indicators";
import { drawChart, getKey } from "../utils";
import { coinsMap } from "../candles_Process";
import { trade, tradedInstrument } from "./risk-manager";

interface Trade {
    price: number;
    size: number;
    side: "Buy" | "Sell";
    timestamp: number;
    symbol: string
}
interface CVDState {
    cvd: number;
    cvdHistory: number[];
    trades: Trade[];
    // EMA: number[]
    shortEMA: number[];
    longEMA: number[];
    bearishSignal: boolean | null;
    lastCandleTime: number;
}

export const cvdStates = new Map<string, CVDState>();

const maPeriod = 10;         // number of candles for moving average
const LongMaPeriod = 30;         // number of candles for moving average
const candleMinutes = 1;     // candle duration in minutes
const interval = candleMinutes * 60 * 1000 / 20
const volume_threshold = 25

// let cvd = 0;
// let cvdHistory: number[] = [];
// let trades: Trade[] = [];
// let lastCandleTime = Date.now();
// let shortTradesMaSeries: number[] = []
// let longTradesMaSeries: number[] = []

// export let TradesMaSeries: number[] = []
// export let bearishSignal = null


export function startPublicTradeTracking(symbol: string) {
    if (symbol)
        subscribeToPublicTrade(symbol)
};

export async function killPublicTradeTracking(symbol: string) {
    unsubscribeFromPublicTrade(symbol)
    cvdStates.delete(symbol)
}

export function handlePublicTrade2(msg) {
    if (!msg.data) return;
    const symbol = msg.data[0]?.s;
    if (!symbol) return;

    if (!tradedInstrument || tradedInstrument.symbol !== symbol) {
        console.log("🚀 ~ handlePublicTrade2 ~ tradedInstrument:", tradedInstrument)
        console.log("🚀 ~ handlePublicTrade2 ~ symbol:", symbol)
        return
    }

    if (!cvdStates.has(symbol)) cvdStates.set(symbol, {
        lastCandleTime: Date.now(),
        shortEMA: [],
        longEMA: [],
        trades: [],
        cvdHistory: [],
        cvd: 0,
        bearishSignal: null
    })

    const state = cvdStates.get(symbol);

    for (const t of msg.data) {
        state.trades.push({
            price: parseFloat(t.p),
            size: parseFloat(t.v),
            side: t.S,
            timestamp: t.T,
            symbol: t.s
        });
    }
    checkCandleClose(symbol);
}

function checkCandleClose(symbol: string) {
    const state = cvdStates.get(symbol);
    const now = Date.now();
    if (now - state.lastCandleTime >= interval) {
        computeCandle(symbol);
        state.lastCandleTime = now;
    }
}

function computeCandle(symbol: string) {
    const state = cvdStates.get(symbol);
    const [closePrice] = coinsMap.get(getKey(symbol)).slice(-1)
    for (const t of state.trades) {
        if (t.size * closePrice.kline.close > volume_threshold)
            state.cvd += t.side === "Buy" ? t.size : -t.size;
    }
    state.trades = [];
    if (!state.cvd) return
    state.cvdHistory.push(state.cvd);
    // cvHistory.push(cv)
    if (state.cvdHistory.length > 200) state.cvdHistory.shift();


    state.shortEMA = calculateEMA(state.cvdHistory, maPeriod);
    state.longEMA = calculateEMA(state.cvdHistory, LongMaPeriod);



    // drawChart(symbol, state.cvdHistory, state.shortEMA, state.longEMA);
    // drawChart(symbol, cvHistory, maSeriesBuy, longMaSeriesBuy);



    state.bearishSignal = state.shortEMA[state.shortEMA.length - 1] < state.longEMA[state.longEMA.length - 1]


}

// let to: NodeJS.Timeout;
// export function signalCvd() {
//     let t = 0
//     to = setInterval(() => {
//         const lastTradeMa = shortTradesMaSeries[shortTradesMaSeries.length - 1]
//         traderBoy().send(`lastTradeMa: ${t}
//             diff : ${lastTradeMa - t > 0}`);
//         t = lastTradeMa
//     }, 1000 * 60);
// }
// export const clearTradeTout = () => clearInterval(to)


//     console.log("Green: CVD  |  Blue: MA");
// }

// export function isDivergence(closePrices: number[]) {
//     const close = closePrices[closePrices.length - 1]
//     const priceNewHigh = close > Math.max(...closePrices.slice(-5, -1));
//     const cvdNewHigh = cvd > Math.max(...cvdHistory.slice(-5, -1));
//     if (priceNewHigh && !cvdNewHigh) {
//         traderBoy().send(`close: ${close}, ${JSON.stringify(closePrices.slice(-5, -1))}
//         cvd :${cvd},  ${JSON.stringify(cvdHistory.slice(-5, -1))}`);
//         return true
//     } return false
// };