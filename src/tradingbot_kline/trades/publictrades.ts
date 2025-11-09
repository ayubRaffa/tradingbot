
import { tradedInstrument } from "./risk-manager";
import { subscribeToPublicTrade, unsubscribeFromPublicTrade } from "../api-client";
import { calculateEMA } from "../indicators";
import { getKey, sleep } from "../utils";
import { coinsMap } from "../candles_Process";
import { traderBoy } from "../alerts/telegram";

interface Trade {
    price: number;
    size: number;
    side: "Buy" | "Sell";
    timestamp: number;
    symbol: string
}

const maPeriod = 10;         // number of candles for moving average
const LongMaPeriod = 60;         // number of candles for moving average
const candleMinutes = 1;     // candle duration in minutes

let cvd = 0;
let cvdHistory: number[] = [];
let trades: Trade[] = [];
let lastCandleTime = Date.now();
const interval = candleMinutes * 60 * 1000 / 20
export let shortTradesMaSeries: number[] = []
let longTradesMaSeries: number[] = []
export let bearishSignal = false
const volume_threshold = 25


export function startPublicTradeTracking(symbol: string) {
    if (symbol)
        subscribeToPublicTrade(symbol)
};

export function killPublicTradeTracking(symbol: string) {
    unsubscribeFromPublicTrade(symbol)
    lastCandleTime = Date.now();
    longTradesMaSeries = []
    shortTradesMaSeries = []
    trades = [];
    cvdHistory = [];
    cvd = 0;
    bearishSignal = null
}

export function handlePublicTrade2(msg) {
    if (!msg.data) return;
    for (const t of msg.data) {
        trades.push({
            price: parseFloat(t.p),
            size: parseFloat(t.v),
            side: t.S,
            timestamp: t.T,
            symbol: t.s
        });
    }
    checkCandleClose();
}

function checkCandleClose() {
    const now = Date.now();
    if (now - lastCandleTime >= interval) {
        computeCandle();
        lastCandleTime = now;
    }
}

function computeCandle() {
    const symbol = trades[0].symbol
    const [closePrice] = coinsMap.get(getKey(symbol)).slice(-1)
    for (const t of trades) {
        if (t.size * closePrice.kline.close > volume_threshold)
            cvd += t.side === "Buy" ? t.size : -t.size;
    }
    trades = [];

    cvdHistory.push(cvd);
    // cvHistory.push(cv)
    if (cvdHistory.length > 200) cvdHistory.shift();

    shortTradesMaSeries = calculateEMA(cvdHistory, maPeriod);
    longTradesMaSeries = calculateEMA(cvdHistory, LongMaPeriod);

    // const maSeriesBuy = calculateEMA(cvHistory, maPeriod)
    // const longMaSeriesBuy = calculateEMA(cvHistory, LongMaPeriod)


    // drawChart(symbol, cvdHistory, shortTradesMaSeries, longTradesMaSeries);
    // drawChart(symbol, cvHistory, maSeriesBuy, longMaSeriesBuy);



    if (tradedInstrument) {
        bearishSignal = shortTradesMaSeries[shortTradesMaSeries.length - 1] < longTradesMaSeries[longTradesMaSeries.length - 1]

    }

    // cvd = 0
    // cv = 0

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

export function isDivergence(closePrices: number[]) {
    const close = closePrices[closePrices.length - 1]
    const priceNewHigh = close > Math.max(...closePrices.slice(-5, -1));
    const cvdNewHigh = cvd > Math.max(...cvdHistory.slice(-5, -1));
    if (priceNewHigh && !cvdNewHigh) {
        traderBoy().send(`close: ${close}, ${JSON.stringify(closePrices.slice(-5, -1))}
        cvd :${cvd},  ${JSON.stringify(cvdHistory.slice(-5, -1))}`);
        return true
    } return false
};