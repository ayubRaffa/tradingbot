import { traderBoy } from "tradingbot_kline/alerts/telegram";
import { Strategies } from "tradingbot_kline/trades/types";
import { CoinMapData, OHLCVT } from "tradingbot_kline/types";



export interface StaircaseParams {
    volatilityMultiplier?: number;      // default 0.8
    histAmplitudePct?: number;          // % of peak hist, default 0.4
    histLookback?: number;              // default 20
    structureSpacing?: number;          // how many candles between swing checks, default 2
    minCandles?: number;                // default 10
}

export interface StaircaseResult {
    bullish: boolean;
    bearish: boolean;
}

export function detectStaircaseTrend(
    candles: OHLCVT[],
    sqzHist: number[],
    atr: number,
    params: StaircaseParams = {}
): StaircaseResult {

    const {
        volatilityMultiplier = 0.8,
        histAmplitudePct = 0.4,
        histLookback = 20,
        structureSpacing = 2,
        minCandles = 10
    } = params;

    const n = candles.length;
    if (n < minCandles || sqzHist.length < n) {
        return { bullish: false, bearish: false };
    }

    // ------------------------
    // 1. VOLATILITY FILTER
    // ------------------------
    const sizes = candles.slice(-5).map(c => c.h - c.l);
    const avgSize = sizes.reduce((a, b) => a + b, 0) / sizes.length;

    const volatilityOK = avgSize < atr * volatilityMultiplier;
    if (!volatilityOK) return { bullish: false, bearish: false };

    // ------------------------
    // 2. MOMENTUM SPEED FILTER
    // ------------------------
    const recentHist = sqzHist.slice(-histLookback);
    const histMax = Math.max(...recentHist.map(h => Math.abs(h)), 0.00001);
    const currentHist = sqzHist[sqzHist.length - 1];

    const momentumOK = Math.abs(currentHist) < histMax * histAmplitudePct;
    if (!momentumOK) return { bullish: false, bearish: false };

    // ------------------------
    // 3. STRUCTURE FILTER
    // ------------------------
    const last = candles.slice(-5);
    const highs = last.map(c => c.h);
    const lows = last.map(c => c.l);

    const i1 = 4;
    const i2 = 4 - structureSpacing;

    const bullishStructure =
        highs[i1] > highs[i2] &&
        lows[i1] > lows[i2];

    const bearishStructure =
        highs[i1] < highs[i2] &&
        lows[i1] < lows[i2];

    // ------------------------
    // 4. FINAL CLASSIFICATION
    // ------------------------
    const bullish =
        bullishStructure &&
        currentHist > 0 &&
        momentumOK &&
        volatilityOK;

    const bearish =
        bearishStructure &&
        currentHist < 0 &&
        momentumOK &&
        volatilityOK;

    return { bullish, bearish };
}


export async function stareCaseXStrategy(symbol: string, candlesHistory: CoinMapData[]): Promise<Strategies["name"]> {
    try {

        const lastHistory = candlesHistory[candlesHistory.length - 1]

        const trend = detectStaircaseTrend(candlesHistory.map(e => e.kline), lastHistory.indicators.sqzHist, lastHistory.indicators.atr, {
            volatilityMultiplier: 0.75,
            histAmplitudePct: 0.35,
            histLookback: 25,
            structureSpacing: 2,
        });

        if (trend.bullish) {
            console.log("lastHistory.indicators.sqzHist", lastHistory.indicators.sqzHist, symbol)
            return "custom"
        }

        return null

    } catch (error) {
        traderBoy().send(`error movingAverageXStrategy: ${error.toString()}`)
    }
}