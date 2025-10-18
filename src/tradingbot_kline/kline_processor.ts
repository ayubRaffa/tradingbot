import { KlineData, OrderBook } from './types';
import logger from './logger';
import { updateHistory, coinsMap } from './candles_Process';
import { getKey, getSymbol } from './utiles';
import { investedInstrument } from './trades/risk-manager';
import { maAlignStrategy, movingAverageXStrategy, MultiFrameAdxStrategy } from './strategies/entry';
import { BOT_CONFIG } from './config';
import { Candidats } from 'tradingbot_kline/Handlers';
import { ExecuteTrade } from './trades/trading';
import { traderBoy } from './alerts/telegram';
import { Market } from './regime';
import { restClient } from './api-client';
import { OrderbookResponseV5 } from 'bybit-api';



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

let v = true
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


    let entries = Array.from(coinsMap.entries())

    entries = entries.filter(([, CandlesHistory]) => !Market(CandlesHistory.map(e => e.heiken)).isHighlyNoisy)

    // const atrSorted = entries
    //     .sort((a, b) => b[1][b[1].length - 1].indicators.atr / b[1][b[1].length - 1].kline.close - a[1][a[1].length - 1].indicators.atr / a[1][a[1].length - 1].kline.close)


    if (v) {
        v = false
        const leastNoisyMarkets = entries
            .filter(([, CandlesHistory]) => !Market(CandlesHistory.map(e => e.heiken)).isNoisy && CandlesHistory[CandlesHistory.length - 1].indicators.atr / CandlesHistory[CandlesHistory.length - 1].kline.close > 0.004)
        traderBoy().send(`leastNoisyMarkets: 
      ${JSON.stringify(leastNoisyMarkets.map(e => e[0]))}
      `);
    }

    const highAtr = entries.filter(a => a[1][a[1].length - 1].indicators.atr / a[1][a[1].length - 1].kline.close > 0.002)


    for await (const [key, CandlesHistory] of highAtr) {
        const symbol = getSymbol(key)



        const s = await MultiFrameAdxStrategy(symbol, CandlesHistory)
            || await movingAverageXStrategy(symbol, CandlesHistory)
            || await maAlignStrategy(symbol, CandlesHistory)
        // || await testStrategy(symbol, CandlesHistory)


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
    //   GetKlineHistory("1", { symbols: [candidat.symbol], preorityzeHeiken: true }),
    //   GetKlineHistory("1", { symbols: ["BTCUSDT"], preorityzeHeiken: true })
    // ])

    // const btc = coinsMap.get(getKey("BTCUSDT", "1")).map(e => e.heiken).filter(e => !!e)
    // const coin = coinsMap.get(getKey(candidat.symbol, "1")).map(e => e.heiken).filter(e => !!e)

    // if (btc.length >= 25 && coin.length >= 25) {
    //   const agreement = directionalAgreement(btc, coin, 3, 25)
    //   traderBoy().send(`${candidat.symbol} ,${agreement}`)
    // }



    ExecuteTrade(candidat.symbol, candidat.str)
}

export async function getMaxPositionSize(symbol: string, lastPrice: number, windowPct: number) {

    const { result } = await restClient.getOrderbook({ symbol, category: "spot", limit: 200 })


    // const d: OrderbookResponseV5 = Array.isArray(msg.data) ? msg.data[0] : msg.data;
    if (result && result.a && result.b) {
        // convert strings to numbers and store
        const asks = (result.a as [string, string][]).map(([p, s]) => [Number(p), Number(s)] as [number, number]);
        const bids = (result.b as [string, string][]).map(([p, s]) => [Number(p), Number(s)] as [number, number]);


        // if confirming, update last snapshot for later assessment

        // return computeOrderbookImbalance({ bids, asks }, lastPrice, IMB_PCT, IMB_TOP_LEVELS);

        // const asks = (d.a as [string, string][]).map(([p, s]) => ({ price: Number(p), size: Number(s) }));
        // const bids = (d.b as [string, string][]).map(([p, s]) => ({ price: Number(p), size: Number(s) }));
        //
        const orderbook = { bids, asks };
        const midPrice = lastPrice;
        const candles = coinsMap.get(getKey(result.s)).map(e => e.kline)
        const avgVol = candles.slice(-10).reduce((s, c) => s + c.volume, 0) / 10;

        const upLimit = midPrice * (1 + windowPct / 100);
        const downLimit = midPrice * (1 - windowPct / 100);

        const asksInWindow = orderbook.asks.filter(l => l[0] > midPrice && l[0] <= upLimit);
        console.log("🚀 ~ getMaxPositionSize ~ asksInWindow:", asksInWindow)
        const bidsInWindow = orderbook.bids.filter(l => l[0] < midPrice && l[0] >= downLimit);
        // const { asksInWindow, bidsInWindow } = filterOrderbookWindow(orderbook, midPrice, windowPrc)

        const accumulatedAsksSizes = asksInWindow.reduce((a, c) => a + c[1], 0)
        console.log("🚀 ~ getMaxPositionSize ~ accumulatedAsksSizes:", accumulatedAsksSizes)

        return { accumulatedAsksSizes }

    }
}
// function filterOrderbookWindow(orderbook: OrderBook, midPrice: number, windowPct: number) {
//     const upLimit = midPrice * (1 + windowPct / 100);
//     const downLimit = midPrice * (1 - windowPct / 100);

//     const asksInWindow = orderbook.asks.filter(l => l[0] > midPrice && l[0] <= upLimit);
//     const bidsInWindow = orderbook.bids.filter(l => l[0] < midPrice && l[0] >= downLimit);
//     return { asksInWindow, bidsInWindow };
// }