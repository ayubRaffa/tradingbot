
import { plot, green, blue } from "asciichart";
import { traderBoy } from "./alerts/telegram";
import { tradedInstrument } from "./trades/risk-manager";
import { subscribeToPublicTrade, unsubscribeFromPublicTrade } from "./api-client";

interface Trade {
    price: number;
    size: number;
    side: "Buy" | "Sell";
    timestamp: number;
}

const maPeriod = 60;         // number of candles for moving average
const candleMinutes = 1;     // candle duration in minutes

let cvd = 0;
let cvdHistory: number[] = [];
let trades: Trade[] = [];
let lastCandleTime = Date.now();
const interval = candleMinutes * 60 * 1000;
let sendAlert = 0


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
}

export function handlePublicTrade2(msg) {


    // const data = JSON.parse(msg.toString());
    if (!msg.data) return;
    for (const t of msg.data) {
        trades.push({
            price: parseFloat(t.p),
            size: parseFloat(t.v),
            side: t.S,
            timestamp: t.T,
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
    trades = [];

    cvdHistory.push(cvd);
    if (cvdHistory.length > maPeriod) cvdHistory.shift();

    const maSeries = calculateEMA(cvdHistory, maPeriod);
    const lastMA = maSeries[maSeries.length - 1];
    const crossedBelow = cvd < lastMA;

    drawChart(cvdHistory, maSeries);

    if (crossedBelow) {
        console.log("⚠️ CVD dropped below MA — possible weakness");
        if (tradedInstrument && sendAlert > 10)
            traderBoy().send(`crossedBelow: ${tradedInstrument.symbol}`);
    }
}
function movingAverage(data: number[], period: number): number[] {
    const result: number[] = [];
    for (let i = 0; i < data.length; i++) {
        const slice = data.slice(Math.max(0, i - period + 1), i + 1);
        result.push(slice.reduce((a, b) => a + b, 0) / slice.length);
    }
    return result;
}
function calculateEMA(data: number[], period: number): number[] {
    const k = 2 / (period + 1);
    const ema: number[] = [];
    let prevEma: number | null = null;

    for (let i = 0; i < data.length; i++) {
        const val = data[i];
        if (prevEma == null) prevEma = val;
        else prevEma = val * k + prevEma * (1 - k);
        ema.push(prevEma);
    }

    return ema;
}

function signal(cvd: number, ma: number) {
    console.log("⚠️ CVD dropped below its MA — possible weakening pressure.", { cvd, ma });
}

function drawChart(cvdSeries: number[], maSeries: number[]) {
    console.clear();
    console.log(plot(
        [cvdSeries, maSeries],
        {
            height: 20,
            colors: [green, blue],
            format: (x) => x.toFixed(2),


        }
    ));

    console.log("Green: CVD  |  Blue: MA");
}