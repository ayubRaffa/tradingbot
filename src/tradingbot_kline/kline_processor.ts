import { OHLCV } from './types';
import logger from './logger';
import { updateHistory, coinsMap } from './candles_Process';
import { getKey, getSymbol } from './utils';
import { BOT_CONFIG } from './config';
import { Candidates } from 'tradingbot_kline/Handlers';
import { ExecuteTrade } from './trades/trading';
import { traderBoy } from './alerts/telegram';
import { tradedInstrument } from './trades/risk-manager';
import { ZeroTradesAvg } from './regime';
import { movingAverageXStrategy } from './strategies/ma';
import { oversoldStrategy } from './strategies/boll';
import { instruments } from './api-client';
import { movingAverageX2Strategy } from './strategies/ma2';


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
        if (ZeroTradesAvg(c.map(e => e.kline), 20) >= 0.8)
            return false

        const priceChangePct = c[c.length - 1].indicators.atr / c[c.length - 1].kline.close * 100

        return priceChangePct > 0.1 && priceChangePct < 0.8
    })

    // v = false


    console.info(`entries.length: ${entries.length} `);


    for await (const [key, c] of entries) {
        const symbol = getSymbol(key)




        const s = await movingAverageX2Strategy(symbol, c)
            || await oversoldStrategy(symbol, c)
        // || await movingAverageXStrategy(symbol, c)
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
        return { atrPercent: indicators.atr / kline.close, candidate: c, turnOver: kline.volume * kline.close }
    })
    // .filter(e => !e.isNoisy)

    const { candidate } = filteredCandidates.length
        ? filteredCandidates.sort((a, b) => b.turnOver - a.turnOver)[0]
        : {}


    if (!candidate) return



    ExecuteTrade(candidate.symbol, candidate.str)
}

