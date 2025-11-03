import { OHLCV } from './types';
import logger from './logger';
import { updateHistory, coinsMap } from './candles_Process';
import { getKey, getSymbol } from './utils';
import { movingAverageXStrategy } from './strategies/entry';
import { BOT_CONFIG } from './config';
import { Candidates } from 'tradingbot_kline/Handlers';
import { ExecuteTrade } from './trades/trading';
import { traderBoy } from './alerts/telegram';
import { tradedInstrument } from './trades/risk-manager';
import { ZeroTradesAvg } from './regime';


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

    // subscribeToPublicTrade("BTCUSDT")



    // for (const [k, c] of entries) {
    //     BreakOutStrategy(getSymbol(k), c)
    // }

    if (
        tradedInstrument
        && !tradedInstrument.timedOut
    ) return



    let entries = Array.from(coinsMap.entries())


    entries = entries.filter(([k, c]) => {
        // const m = Market(c.map(e => e.heiken)).isNoisy
        if (ZeroTradesAvg(c.map(e => e.kline), 20) >= 0.5)
            return false

        // if ((/belus/i).test(k)) {
        // traderBoy().send(`n:  ${m.isNoisy} w: ${m.noises}`)
        // console.log(c.map(e => e.heiken))
        // };
        // if (m) return false
        const priceChangePct = c[c.length - 1].indicators.atr / c[c.length - 1].kline.close * 100
        // if (v && priceChange > 0.015) traderBoy().send(`extreme volatility: ${k}`);

        return priceChangePct > 0.1 && priceChangePct < 0.7
    })

    // v = false


    // traderBoy().send(`highAtr.length: ${entries.length} `);


    for await (const [key, c] of entries) {
        const symbol = getSymbol(key)


        // await resistanceBreakStrategy(symbol, c)

        const s = await movingAverageXStrategy(symbol, c)
        // || await maAlignStrategy(symbol, c)
        // || await MultiFrameAdxStrategy(symbol, c)
        // || await testStrategy(symbol, c) await OverSoldStrategy(symbol, c)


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
        // const isNoisy = isNoisyMarket(history.map(e => e.heiken), c.symbol)
        return { atrPercent: indicators.atr / kline.close, candidate: c }
    })
    // .filter(e => !e.isNoisy)

    const { candidate } = filteredCandidates.length ? filteredCandidates.sort((a, b) => b.atrPercent - a.atrPercent)[0] : {}
    if (!candidate) return

    // const ha = coinsMap.get(getKey(candidate.symbol)).map(e => e.heiken).filter(e => e)
    //     const maShort = coinsMap.get(getKey(candidate.symbol)).map(e => e?.indicators?.ma?.long).filter(e => e)
    //     const maEma = coinsMap.get(getKey(candidate.symbol)).map(e => e?.indicators?.ema?.medium).filter(e => e)


    //     const shortMaAnalytics_short_Smooth = analyzeMASmooth(maShort.slice(-25))
    //     const emaMaAnalytics_short_Smooth = analyzeMASmooth(maEma.slice(-25))

    //     const shortMaAnalytics_long_smooth = analyzeMASmooth(maShort.slice(-50))
    //     const emaMaAnalytics_long_smooth = analyzeMASmooth(maEma.slice(-50))



    //     traderBoy().send(`market ${candidate.symbol}:

    // shortMaAnalytics_25:
    // {
    //     straightness:${shortMaAnalytics_short_Smooth.straightness}
    //     cyclePeriod:${shortMaAnalytics_short_Smooth.cyclePeriod}
    //     avgCurv:${shortMaAnalytics_short_Smooth.avgCurv}
    //     avgSegment:${shortMaAnalytics_short_Smooth.avgSegment}
    //     turns:${shortMaAnalytics_short_Smooth.turns}
    //     smoothness:${shortMaAnalytics_short_Smooth.smoothness}
    //     bendScore:${shortMaAnalytics_short_Smooth.bendScore}
    //     shape:${shortMaAnalytics_short_Smooth.shape}
    // }

    // emaMaAnalytics_25:
    // {
    //     straightness:${emaMaAnalytics_short_Smooth.straightness}
    //     cyclePeriod:${emaMaAnalytics_short_Smooth.cyclePeriod}
    //     avgCurv:${emaMaAnalytics_short_Smooth.avgCurv}
    //     avgSegment:${emaMaAnalytics_short_Smooth.avgSegment}
    //     turns:${emaMaAnalytics_short_Smooth.turns}
    //     smoothness:${emaMaAnalytics_short_Smooth.smoothness}
    //     bendScore:${emaMaAnalytics_short_Smooth.bendScore}
    //     shape:${emaMaAnalytics_short_Smooth.shape}
    // }

    // shortMaAnalytics_50:
    // {
    //     straightness:${shortMaAnalytics_long_smooth.straightness}
    //     cyclePeriod:${shortMaAnalytics_long_smooth.cyclePeriod}
    //     avgCurv:${shortMaAnalytics_long_smooth.avgCurv}
    //     avgSegment:${shortMaAnalytics_long_smooth.avgSegment}
    //     turns:${shortMaAnalytics_long_smooth.turns}
    //     smoothness:${shortMaAnalytics_long_smooth.smoothness}
    //     bendScore:${shortMaAnalytics_long_smooth.bendScore}
    //     shape:${shortMaAnalytics_long_smooth.shape}
    // }

    // emaMaAnalytics_50:
    // {
    //     straightness:${emaMaAnalytics_long_smooth.straightness}
    //     cyclePeriod:${emaMaAnalytics_long_smooth.cyclePeriod}
    //     avgCurv:${emaMaAnalytics_long_smooth.avgCurv}
    //     avgSegment:${emaMaAnalytics_long_smooth.avgSegment}
    //     turns:${emaMaAnalytics_long_smooth.turns}
    //     smoothness:${emaMaAnalytics_long_smooth.smoothness}
    //     bendScore:${emaMaAnalytics_long_smooth.bendScore}
    //     shape:${emaMaAnalytics_long_smooth.shape}
    // }


    //         `);

    ExecuteTrade(candidate.symbol, candidate.str)
}

