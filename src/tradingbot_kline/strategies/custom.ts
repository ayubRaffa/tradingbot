import { getEMA } from "tradingbot_kline/indicators";
import { Strategies } from "tradingbot_kline/trades/types";
import { CoinMapData, OHLCVT } from "tradingbot_kline/types";


export interface EntryFilterOptions {
    structure?: boolean;        // HL+HH detection
    trend?: boolean;            // EMA alignment
    volatility?: boolean;       // ATR filter
    pullback?: boolean;         // EMA20 pullback
    trigger?: boolean;          // breakout candle trigger
    wickFilter?: boolean;       // abnormal wick removal
    noiseFilter?: boolean;      // ER / KAMA noise exclusion
}

export interface EntryResult {
    entry: boolean;
    reason?: string[];
}

/* ---------- Utility Calculations ---------- */

// const ema = (data: number[], length: number): number => {
//     if (data.length < length) return NaN;
//     const k = 2 / (length + 1);
//     let e = data[0];
//     for (let i = 1; i < data.length; i++) e = data[i] * k + e * (1 - k);
//     return e;
// };

// const trueRange = (c: OHLCVT, prev: OHLCVT): number =>
//     Math.max(
//         c.h - c.l,
//         Math.abs(c.h - prev.c),
//         Math.abs(c.l - prev.c),
//     );

// const atr = (candles: OHLCVT[], length: number): number => {
//     if (candles.length < length + 1) return NaN;
//     const trs: number[] = [];
//     for (let i = candles.length - length; i < candles.length; i++) {
//         trs.push(trueRange(candles[i], candles[i - 1]));
//     }
//     return trs.reduce((a, b) => a + b, 0) / trs.length;
// };

// Efficiency Ratio (noise filter)
// const efficiencyRatio = (candles: OHLCVT[], length: number) => {
//     const recent = candles.slice(-length);
//     const change = Math.abs(recent[recent.length - 1].c - recent[0].c);
//     let volatility = 0;
//     for (let i = 1; i < recent.length; i++) {
//         volatility += Math.abs(recent[i].c - recent[i - 1].c);
//     }
//     return volatility === 0 ? 0 : change / volatility;
// };

/* ================================================================
   MAIN FILTERED ENTRY FUNCTION
================================================================ */

export function detectLongEntry(
    state: CoinMapData[],
    // HTF_state: CoinMapData[],
    options: EntryFilterOptions = {},
): EntryResult {

    const candles = state.map(e => e.kline)

    const reason: string[] = [];
    const c = candles[candles.length - 1];
    const p = candles[candles.length - 2];

    /* ---------------------------------------------------------------
       FILTER 1 — STRUCTURE (HL + HH)
    ---------------------------------------------------------------- */
    if (options.structure) {
        const hl = c.l > p.l;
        const hh = c.h > p.h;
        if (!(hl && hh)) return { entry: false };
        reason.push("Structure OK");
    }

    /* ---------------------------------------------------------------
       FILTER 2 — TREND CONFIRMATION (EMA20 > EMA50, price > EMA20)
    ---------------------------------------------------------------- */
    if (options.trend) {
        const closes = candles.map(c => c.c);
        const ema20 = getEMA(candles, 20);
        const ema50 = getEMA(candles, 50);

        if (!(c.c > ema20 && ema20 > ema50)) return { entry: false };
        reason.push("Trend OK");
    }

    /* ---------------------------------------------------------------
       FILTER 3 — VOLATILITY (ATR Healthy)
    ---------------------------------------------------------------- */
    if (options.volatility) {
        const atr14 = state[state.length - 1].indicators.atr;
        const atrSMA = state[state.length - 2].indicators.atr;

        if (isNaN(atr14) || isNaN(atrSMA)) return { entry: false };
        // ATR rising but not exploding
        if (!(atr14 > atrSMA && atr14 < atrSMA * 2.5)) return { entry: false };

        reason.push("ATR OK");
    }

    /* ---------------------------------------------------------------
       FILTER 4 — PULLBACK VALUE (price rebounded from EMA20)
    ---------------------------------------------------------------- */
    if (options.pullback) {
        // const closes = candles.map(c => c.c);
        const ema20 = getEMA(candles, 20);

        const touched =
            p.l <= ema20 * 1.005 && p.h >= ema20 * 0.995; // touched/fairly near

        if (!touched) return { entry: false };
        reason.push("Pullback OK");
    }

    /* ---------------------------------------------------------------
       FILTER 5 — ENTRY TRIGGER (bullish breakout candle)
    ---------------------------------------------------------------- */
    if (options.trigger) {
        const brokeHigh = c.c > p.h;
        const body = Math.abs(c.c - c.o);
        const range = c.h - c.l;
        const strongBody = body > range * 0.6;

        if (!(brokeHigh && strongBody)) return { entry: false };
        reason.push("Trigger OK");
    }

    /* ---------------------------------------------------------------
       FILTER 6 — WICK FILTER (reject abnormal wicks)
    ---------------------------------------------------------------- */
    if (options.wickFilter) {
        const body = Math.abs(c.c - c.o);
        const upperWick = c.h - Math.max(c.c, c.o);
        const lowerWick = Math.min(c.c, c.o) - c.l;

        if (upperWick / body > 2 || lowerWick / body > 2) return { entry: false };
        reason.push("Wick Filter OK");
    }

    /* ---------------------------------------------------------------
       FILTER 7 — CHAOS / NOISE FILTER (ER)
    ---------------------------------------------------------------- */
    if (options.noiseFilter) {
        const er = state.slice(-5).find(e => e.indicators.er35 > 0.3);
        if (!er) return { entry: false }; // too noisy → avoid
        reason.push("Noise Filter OK");
    }

    /* ---------------------------------------------------------------
       ALL FILTERS PASSED
    ---------------------------------------------------------------- */
    return { entry: true, reason };
}

export async function CustomStrategy(symbol: string, candlesHistory: CoinMapData[]): Promise<Strategies["name"]> {

    try {


        const result = detectLongEntry(candlesHistory, {
            structure: true,
            trend: true,
            volatility: true,
            pullback: true,
            trigger: true,
            wickFilter: true,
            noiseFilter: true,
        });

        if (result.entry) {
            // console.log("ENTRY CANDLE:", result.reason);
            // console.log(symbol, new Date(candlesHistory.slice(-1)[0].kline.t))
            return "custom"
        }
    } catch (error) {
        console.log("🚀 ~ CustomStrategy ~ error:", error)

    }


}
