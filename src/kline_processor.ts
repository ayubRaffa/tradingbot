import { Intervals, OHLCVT } from './types';
import { updateHistory, coinsMap } from './candles_Process';
import { getKey, getSymbol } from './utils';
import { BOT_CONFIG } from './config';
import { Candidates } from 'Handlers';
import { ExecuteTrade } from './trades/trading';
import { traderBoy } from './alerts/telegram';
import { ZeroTradesAvg } from './regime';
import { cvdStates, killPublicTradeTracking, startPublicTradeTracking } from './trades/publictrades';
import { tradesState, tradingHelpers } from './trades/risk-manager';
import { KamaV2Strategy, movingAverage_Kama2Strategy } from './strategies/ma';


export let processedKlines = 0


export function processKlineRawData(data): boolean | null {
    if (!data || !data.topic || !data.data) return null;

    try {
        const topicParts = data.topic.split('.');
        const symbol = topicParts[2];
        // const interval = topicParts[1];

        const kline = data.data[0] || data.data;


        processedKlines++

        // // Check if we should process this Kline
        // if (!shouldProcessKline(symbol, parseInt(kline.timestamp) || Date.now())) {
        //   return null;
        // }
        const isClosed = kline.confirm === true || kline.confirm === "true";
        if (!isClosed) return null


        if (!kline.close && !kline[4] || (!kline.high && !kline.h && !kline[2])) {
            traderBoy().send(`kline missing,${symbol} ${kline?.toString()}`)
            return null
        }

        const klineData: OHLCVT = {
            t: Number(kline.start || kline.t || kline[0] || 0),
            o: Number(kline.open ?? kline.o ?? kline[1] ?? 0),
            h: Number(kline.high ?? kline.h ?? kline[2] ?? 0),
            l: Number(kline.low ?? kline.l ?? kline[3] ?? 0),
            c: Number(kline.close ?? kline.c ?? kline[4] ?? 0),
            v: Number(kline.volume ?? kline.v ?? kline[5] ?? 0),
            // turnover: kline?.turnover,
            // confirm: Boolean(kline.confirm),
        };

        // Update history
        updateHistory(getKey(symbol), klineData)

        return true
    } catch (error) {
        console.error('Error processing Kline data:', error);
        return null;
    }
}

// let v = true
export async function AnalyzeKline() {


    try {

        // if (tradesState.size)
        //     return



        const entries = Array.from(coinsMap.entries())
            .filter(([, c]) => {
                // const m = Market(c.map(e => e.heiken)).isNoisy
                if (ZeroTradesAvg(c.map(e => e.k), 10) > 0.20) {
                    return false
                }

                const priceChangePct = c[c.length - 1].inds.atr / c[c.length - 1].k.c * 100
                return priceChangePct > 0.1 && priceChangePct < 1
            })


        console.info(`entries.length: ${entries.length} `);


        for await (const [key, c] of entries) {
            const symbol = getSymbol(key)




            const s = await KamaV2Strategy(symbol, c)

            if (s)
                console.log("🚀 ~ AnalyzeKline ~ s:", s)




            if (s) Candidates.push({ str: s, symbol });

            (["1", "3", "5", "15", "30", "60", "240", "720", "D"] as Intervals[]).filter(e => e !== BOT_CONFIG.KLINE_INTERVAL).forEach(i => {
                coinsMap.delete(getKey(symbol, i))
            })


        }

        if (Candidates.length)
            for (let i = 0; i < Candidates.length; i++) {
                const c = Candidates[i]
                await ExecuteTrade(c.symbol, c.str)
            }


        // decideInstrument(Candidates)

        Candidates.length = 0


    } catch (error) {
        await traderBoy().send(`error at analyze kline ${error?.message}`)
    }
}


// async function decideInstrument(candidates: typeof Candidates) {


//     //*filter noisy regimes
//     const { candidate } = candidates.map(c => {
//         const history = coinsMap.get(getKey(c.symbol))
//         const { inds, k } = history[history.length - 1]
//         // const isNoisy = isNoisyMarket(history.map(e => e.heiken), c.symbol)
//         return { atrPercent: inds.atr / k.c, candidate: c, turnOver: k.v * k.c }
//     }).sort((a, b) => b.turnOver - a.turnOver)[0]
//     // .filter(e => !e.isNoisy)


//     ExecuteTrade(candidate.symbol, candidate.str)

// }

// interface inst {
//     atrPercent: number;
//     candidate: typeof Candidates[0];
//     turnOver: number;
// }

// function makeDecision(instruments: inst[]) {
//     const symbols = instruments.map(e => e.candidate.symbol)
//     console.log("🚀 ~ makeDecision ~ symbols:", symbols)
//     startPublicTradeTracking(symbols)

//     tradingHelpers.deciding = true

//     const bullishInstruments: inst[] = []
//     setTimeout(() => {

//         instruments.forEach((e) => {
//             const cvdState = cvdStates.get(e.candidate.symbol)
//             if (!cvdState || !cvdState.vdEma?.length) return
//             const [last] = cvdState.vdEma.slice(-1)
//             const BUavg = cvdState.vdEma.filter(e => e > 0).slice(-10).reduce((sum, p) => sum + p, 0) / 10
//             const BEavg = cvdState.vdEma.filter(e => e < 0).slice(-10).reduce((sum, p) => sum + p, 0) / 10
//             const b = last - BUavg > 0 ? "bullish" : last + BEavg < 0 ? "bearish" : "range"
//             if (b === 'bullish') bullishInstruments.push(e)

//         });

//         const { candidate } = bullishInstruments.length ? bullishInstruments.sort((a, b) => b.turnOver - a.turnOver)[0] : {}

//         if (candidate) {
//             killPublicTradeTracking(symbols.filter(e => e !== candidate.symbol))
//             ExecuteTrade(candidate.symbol, candidate.str)
//         } else {
//             tradingHelpers.deciding = false
//             killPublicTradeTracking(symbols.filter(e => e !== candidate.symbol))
//             return
//         }


//     }, 1000 * 60 - 500);

// };
