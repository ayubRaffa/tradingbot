/* eslint-disable no-unused-vars */
import { KlineData } from './types';
import logger from './logger';
import { updateHistory, coinsMap } from './candles_Process';
import { getKey, getSymbol } from './utiles';
import { investedInstrument } from './trades/risk-manager';
import { maAlignStrategy, movingAverageXStrategy, MultiFrameAdxStrategy, OverSoldStrategy } from './strategies/entry';
import { BOT_CONFIG } from './config';
import { Candidats } from 'tradingbot_kline/Handlers';
import { ExecuteTrade } from './trades/trading';
import { traderBoy } from './alerts/telegram';
import { Market } from './regime';
import { GetKlineHistory, restClient } from './api-client';


export let processedKlines = 0


export function processKlineRawData(data): boolean | null {
    if (!data || !data.topic || !data.data) return null;

    try {
        const topicParts = data.topic.split('.');
        const symbol = topicParts[2];
        const interval = topicParts[1];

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

        const klineData: KlineData = {
            symbol,
            interval,
            timestamp: Number(kline.start || kline.t || kline[0] || 0),
            open: Number(kline.open ?? kline.o ?? kline[1] ?? 0),
            high: Number(kline.high ?? kline.h ?? kline[2] ?? 0),
            low: Number(kline.low ?? kline.l ?? kline[3] ?? 0),
            close: Number(kline.close ?? kline.c ?? kline[4] ?? 0),
            volume: Number(kline.volume ?? kline.v ?? kline[5] ?? 0),
            turnover: kline?.turnover,
            confirm: Boolean(kline.confirm),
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
        investedInstrument
        && !investedInstrument.timedOut
    ) return


    const entries = Array.from(coinsMap.entries())
        .filter(([, c]) => {
            const m = Market(c.map(e => e.heiken))
            const n = m.isNoisy
            const isHighAtr = c[c.length - 1].indicators.atr / c[c.length - 1].kline.close > 0.0015

            return !n && isHighAtr
        })



    traderBoy().send(`highAtr.length: ${entries.length}`);


    for await (const [key, c] of entries) {
        const symbol = getSymbol(key)



        const s = await MultiFrameAdxStrategy(symbol, c)
            || await movingAverageXStrategy(symbol, c)
            || await maAlignStrategy(symbol, c)
            || await OverSoldStrategy(symbol,c)
        // || await testStrategy(symbol, c)


        if (s) Candidats.push({ str: s, symbol })

            ; (["1", "3", "5", "15", "30", "60", "240"]).filter(e => e !== BOT_CONFIG.KLINE_INTERVAL).forEach(i => {
                coinsMap.delete(getKey(symbol, i))
            })


    }

    if (Candidats.length)
        decidyInstrument(Candidats)

    Candidats.length = 0
    // const CandlesHistory = coinsMap.get(getKey(symbol))


}


async function decidyInstrument(candidats: typeof Candidats) {

    // traderBoy().send(`candidats: ${candidats.map(e => e.symbol).join(" , ")}`);



    //*filter noisy regims
    const filtredCondidats = candidats.map(c => {
        const history = coinsMap.get(getKey(c.symbol))
        const { indicators, kline } = history.slice().pop()
        // const isNoisy = isNoisyMarket(history.map(e => e.heiken), c.symbol)
        return { atrPersent: indicators.atr / kline.close, candidat: c }
    })
    // .filter(e => !e.isNoisy)

    const { candidat } = filtredCondidats.length ? filtredCondidats.sort((a, b) => b.atrPersent - a.atrPersent)[0] : {}
    if (!candidat) return


    //* btc directional agreement
    // await Promise.all([
    //     //   GetKlineHistory("1", { symbols: [candidat.symbol] }),
    //     GetKlineHistory("1", { symbols: ["BTCUSDT"] })
    // ])


    // const coin = coinsMap.get(getKey(candidat.symbol, "1")).map(e => e.heiken).filter(e => !!e)

    // if (btc.length >= 25 && coin.length >= 25) {
    //   const agreement = directionalAgreement(btc, coin, 3, 25)
    //   traderBoy().send(`${candidat.symbol} ,${agreement}`)
    // }




    const ha = coinsMap.get(getKey(candidat.symbol)).slice().map(e => e.heiken)
    traderBoy().send(`market ${candidat.symbol}: ${Market(ha).noises}`);


    ExecuteTrade(candidat.symbol, candidat.str)
}

