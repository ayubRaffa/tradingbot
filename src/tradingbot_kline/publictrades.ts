
import { tradedInstrument } from "./trades/risk-manager";
import { subscribeToPublicTrade, unsubscribeFromPublicTrade } from "./api-client";
import { calculateEMA } from "./indicators";
import { drawChart } from "./utils";

interface Trade {
    price: number;
    size: number;
    side: "Buy" | "Sell";
    timestamp: number;
    symbol: string
}

const maPeriod = 10;         // number of candles for moving average
const LongMaPeriod = 30;         // number of candles for moving average
const candleMinutes = 1;     // candle duration in minutes

let cvd = 0;
let cvdHistory: number[] = [];
let trades: Trade[] = [];
let lastCandleTime = Date.now();
const interval = candleMinutes * 60 * 1000 / 20
let sendAlert = 0
export let shortTradesMaSeries: number[] = []
let longTradesMaSeries: number[] = []
export let bearishSignal = false
// export let drasticDrop = false


export function startPublicTradeTracking(symbol: string) {
    if (symbol)
        subscribeToPublicTrade(symbol)
};

export function killPublicTradeTracking(symbol: string) {
    unsubscribeFromPublicTrade(symbol)
    sendAlert = 0
    lastCandleTime = Date.now();
    trades = [];
    cvdHistory = [];
    cvd = 0;
    bearishSignal = false
    sendAlert = 0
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
        sendAlert++
        computeCandle();
        lastCandleTime = now;
    }
}

function computeCandle() {
    for (const t of trades) {
        cvd += t.side === "Buy" ? t.size : -t.size;
    }
    const symbol = trades[0].symbol
    trades = [];

    cvdHistory.push(cvd);
    // cvHistory.push(cv)
    if (cvdHistory.length > 200) cvdHistory.shift();

    shortTradesMaSeries = calculateEMA(cvdHistory, maPeriod);
    longTradesMaSeries = calculateEMA(cvdHistory, LongMaPeriod);

    // const maSeriesBuy = calculateEMA(cvHistory, maPeriod)
    // const longMaSeriesBuy = calculateEMA(cvHistory, LongMaPeriod)


    drawChart(symbol, cvdHistory, shortTradesMaSeries, longTradesMaSeries);
    // drawChart(symbol, cvHistory, maSeriesBuy, longMaSeriesBuy);



    if (tradedInstrument && sendAlert > 10) {
        bearishSignal = shortTradesMaSeries[shortTradesMaSeries.length - 1] < longTradesMaSeries[longTradesMaSeries.length - 1]
        // if (bearishSignal) traderBoy().send(`bearishSignal: ${symbol}`);
        // if (bullishSignal) traderBoy().send(`bullishSignal: ${symbol}`);


    }

    // cvd = 0
    // cv = 0

}


// function signal(cvd: number, ma: number) {
//     console.log("⚠️ CVD dropped below its MA — possible weakening pressure.", { cvd, ma });
// }

// function drawChart(cvdSeries: number[], maSeries: number[]) {
//     console.clear();
//     console.log(plot(
//         [cvdSeries, maSeries],
//         {
//             height: 20,
//             colors: [green, blue],
//             format: (x) => x.toFixed(2),
//         }
//     ));

//     console.log("Green: CVD  |  Blue: MA");
// }

// export function isDivergence(closePrices: number[], lastPrice: number) {
//     // const prevPrice = closePrices[closePrices.length - 2];
//     if (lastPrice === prevPrice) return
//     prevPrice = lastPrice
//     const priceNewHigh = lastPrice > Math.max(...closePrices.slice(-5));
//     const cvdNewHigh = cvd > Math.max(...cvdHistory.slice(-5));
//     return priceNewHigh && !cvdNewHigh
// };