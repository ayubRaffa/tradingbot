import { OHLCVT } from './types';
import { updateHistory, coinsMap } from './candles_Process';
import { getInterval, getKey } from './utils';
import { handleKlineUpdate } from 'Handlers';
import { ExecuteTrade } from './trades/trading';
import { traderBoy } from './alerts/telegram';
import { KamaV2Strategy } from './strategies/ma';
import { BOT_CONFIG } from 'config';
import { Strategies } from 'trades/types';


const Candidates: { str: Strategies["name"], key: string }[] = []
const a = []


export function processKlineRawData(res): string | null {
    if (!res.data[0].confirm) return null

    try {
        const topicParts = res.topic.split('.');
        const symbol = topicParts[2];
        const interval = topicParts[1];

        const kline = res.data[0];


        const isClosed = kline.confirm === true || kline.confirm === "true";
        if (!isClosed) return null


        if (!kline.close && !kline[4] || (!kline.high && !kline.h && !kline[2])) {
            traderBoy().send(`kline missing,${symbol} ${kline?.toString()}`)
            return null
        }

        const klineData: OHLCVT = {
            t: Number(kline.end || kline.t || kline[0] || 0),
            o: Number(kline.open ?? kline.o ?? kline[1] ?? 0),
            h: Number(kline.high ?? kline.h ?? kline[2] ?? 0),
            l: Number(kline.low ?? kline.l ?? kline[3] ?? 0),
            c: Number(kline.close ?? kline.c ?? kline[4] ?? 0),
            v: Number(kline.volume ?? kline.v ?? kline[5] ?? 0),
            // turnover: kline?.turnover,
            // confirm: Boolean(kline.confirm),
        };

        // Update history
        updateHistory(getKey(symbol, interval), klineData)

        if (!a.includes(symbol)) {
            a.push(symbol);
            BOT_CONFIG.KLINE_INTERVALS
                .filter((int) => int !== "1")
                .forEach((int) => {
                    (function () {
                        const s = symbol
                        const i = int
                        const k = getKey(s, i)
                        const c = () => {
                            const state = coinsMap.get(k)
                            const state1m = coinsMap.get(getKey(s, "1"))
                            handleKlineUpdate({
                                topic: `kline.${k}`,
                                data: [
                                    {
                                        close: state1m[state1m.length - 1].k.c,
                                        high: state1m.slice(-i).sort((a, b) => b.k.h - a.k.h)[0].k.h,
                                        low: state1m.slice(-i).sort((a, b) => a.k.l - b.k.l)[0].k.l,
                                        open: state[state.length - 1].k.c,
                                        end: state1m[state1m.length - 1].k.t,
                                        volume: state1m.slice(-i).reduce((s, c) => s + c.k.v, 0),
                                        confirm: true
                                    }
                                ]
                            })
                        }
                        c()
                        setInterval(c, 1000 * 60 * +i);
                    })()
                })
        }

        return interval
    } catch (error) {
        console.error('Error processing Kline data:', error);
        return null;
    }
}


// let v = true
export async function AnalyzeKline(intervals: string[]) {
    console.log("🚀 ~ AnalyzeKline ~ intervals:", intervals)
    try {

        const entries = Array.from(coinsMap.entries())
            .filter(([key, c]) => {
                if (!intervals.includes(getInterval(key))) return false

                // if (!key.includes("1")) {
                //     console.log(c[c.length - 1].inds)
                //     console.log(c[c.length - 1].k)
                //     console.log(key)
                // }

                const priceChangePct = c[c.length - 1].inds.atr / c[c.length - 1].k.c * 100
                return priceChangePct > 0.05
            })


        console.info(`entries.length: ${entries.length} `);


        for await (const [key, c] of entries) {

            const s = await KamaV2Strategy(key, c)

            if (s) Candidates.push({ str: s, key });

        }
        if (Candidates.length)
            for (let i = 0; i < Candidates.length; i++) {
                const c = Candidates[i]
                await ExecuteTrade(c.key, c.str)
            }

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
