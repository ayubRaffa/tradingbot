import { OHLC, OHLCV } from './types';
import logger from './logger';
import { updateHistory, coinsMap } from './candles_Process';
import { getKey, getSymbol } from './utils';
import { BreakOutStrategy, maAlignStrategy, movingAverageXStrategy, MultiFrameAdxStrategy, OverSoldStrategy } from './strategies/entry';
import { BOT_CONFIG } from './config';
import { Candidates } from 'tradingbot_kline/Handlers';
import { ExecuteTrade } from './trades/trading';
import { traderBoy } from './alerts/telegram';
import { analyzeMASmooth, Market } from './regime';
import { tradedInstrument } from './trades/risk-manager';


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

        const klineData: OHLCV = {
            // timestamp: Number(kline.start || kline.t || kline[0] || 0),
            open: Number(kline.open ?? kline.o ?? kline[1] ?? 0),
            high: Number(kline.high ?? kline.h ?? kline[2] ?? 0),
            low: Number(kline.low ?? kline.l ?? kline[3] ?? 0),
            close: Number(kline.close ?? kline.c ?? kline[4] ?? 0),
            volume: Number(kline.volume ?? kline.v ?? kline[5] ?? 0),
            // turnover: kline?.turnover,
            // confirm: Boolean(kline.confirm),
        };

        // Update history
        updateHistory(getKey(symbol), klineData)

        return true
    } catch (error) {
        logger.error('Error processing Kline data:', error);
        return null;
    }
}

// let v = true
export async function AnalyzeKline() {

    // if (
    //   investedInstrument
    //   && investedInstrument.orderStatus !== "Unfilled"
    //   && investedInstrument.brokeEven
    // ) {
    //   const CandlesHistory = coinsMap.get(getKey(investedInstrument.symbol))
    //   await RedHeikenExitStrategy(investedInstrument.symbol, CandlesHistory)
    // }

    if (
        tradedInstrument
        && !tradedInstrument.timedOut
    ) return


    let entries = Array.from(coinsMap.entries())

    for (const [k, c] of entries) {
        BreakOutStrategy(getSymbol(k), c)
    }



    entries = entries.filter(([k, c]) => {
        const m = Market(c.map(e => e.heiken)).isNoisy


        if (m) return false
        const priceChange = c[c.length - 1].indicators.atr / c[c.length - 1].kline.close
        // if (v && priceChange > 0.015) traderBoy().send(`extreme volatility: ${k}`);

        return priceChange > 0.0008 && priceChange < 0.012
    })

    // v = false


    // traderBoy().send(`highAtr.length: ${entries.length} `);
    // console.log(`highAtr.length: ${entries.length} `)


    for await (const [key, c] of entries) {
        const symbol = getSymbol(key)



        const s = await OverSoldStrategy(symbol, c)
            || await maAlignStrategy(symbol, c)
            || await movingAverageXStrategy(symbol, c)
            || await MultiFrameAdxStrategy(symbol, c)
        // || await testStrategy(symbol, c)


        if (s) Candidates.push({ str: s, symbol });

        (["1", "3", "5", "15", "30", "60", "240"]).filter(e => e !== BOT_CONFIG.KLINE_INTERVAL).forEach(i => {
            coinsMap.delete(getKey(symbol, i))
        })


    }

    if (Candidates.length)
        decideInstrument(Candidates)

    Candidates.length = 0
    // const CandlesHistory = coinsMap.get(getKey(symbol))


}


async function decideInstrument(candidates: typeof Candidates) {

    //*filter noisy regimes
    const filteredCandidates = candidates.map(c => {
        const history = coinsMap.get(getKey(c.symbol))
        const { indicators, kline } = history[history.length - 1]

        const ma = history.slice(-40).map(e => e.indicators?.ma?.short).filter(e => e)

        const { direction, shape, straightness, turns, cyclePeriod, avgCurv, avgSegment, bendScore, normCurv, smoothness } = analyzeMASmooth(ma, 1)
        //         traderBoy().send(`: ${c.symbol}
        // direction:    ${direction}
        // shape:        ${shape}
        // straightness: ${straightness}
        // turns:        ${turns}
        // cyclePeriod:  ${cyclePeriod}
        // avgCurv:      ${avgCurv}
        // avgSegment:   ${avgSegment}
        // bendScore:    ${bendScore}
        // normCurv:     ${normCurv}
        // smoothness:   ${smoothness}
        //         `);
        if (shape !== "curve" && shape !== "straight") return
        if (direction !== 1) return
        if (turns > 2) return
        if (straightness > 5) return
        if (cyclePeriod < 25) return

        return { atrPercent: indicators.atr / kline.close, candidate: c }
    }).filter(e => e)

    const { candidate } = filteredCandidates.length ? filteredCandidates.sort((a, b) => b.atrPercent - a.atrPercent)[0] : {}
    if (!candidate) return


    const history = coinsMap.get(getKey(candidate.symbol))


    const ma = history.slice(-40).map(e => e.indicators?.ma?.short).filter(e => e)

    const { direction, shape, straightness, turns, cyclePeriod, avgCurv, avgSegment, bendScore, normCurv, smoothness } = analyzeMASmooth(ma, 1)

    traderBoy().send(`: ${candidate.symbol}
direction:    ${direction}
shape:        ${shape}
straightness: ${straightness}
turns:        ${turns}
cyclePeriod:  ${cyclePeriod}
avgCurv:      ${avgCurv}
avgSegment:   ${avgSegment}
bendScore:    ${bendScore}
normCurv:     ${normCurv}
smoothness:   ${smoothness}
        `);

    ExecuteTrade(candidate.symbol, candidate.str)
}

