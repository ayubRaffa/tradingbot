/**
 * API client for Bybit Kline data
 */

import { WebsocketClient, RestClientV5 } from 'bybit-api';
import { InstrumentsState, Intervals, TickerData } from '../../types';
import { createRateLimitedRunner, getKey, IntervalToMinutes, ReadJsonFile } from '../../utils';
import { traderBoy } from '../../alerts/telegram';
// import { handleBybitTickers } from './trading';
import { BOT_CONFIG } from 'config';
import { updateHistory } from 'candles_Process';
import { onBybitClosedImCandle } from 'Handlers';
import { PrivateWsClient } from './risk-manager';

export let BybitInstruments: Record<string, { quotePrecision: number, tickSize: number, basePrecision: number, maxOrderQty: number, minOrderQty: number, minOrderAmt: number, maxOrderAmt: number }>

export let monitoredBybitSymbols: string[] = [];
export let highVolumeBybitSymbols: string[] = [];
// export function updateMonitoredSymbol(newList: string[]) { monitoredSymbols = newList }


let wsClient: WebsocketClient = null

export const restClient = new RestClientV5({ testnet: false });

/**
 * WebSocket event handlers
 */
// let isProcessing = false;

export const wsEventHandlers = {
    update: async (res) => {
        if (!res.topic) { console.error('no topic'); return };
        if (res.topic.startsWith("kline")) {
            // if (isProcessing) return;
            // isProcessing = true;
            // try {
            //     await handleBybitTickers(res);
            // } finally {
            //     isProcessing = false;
            // }

            // if ((res.topic as string).includes(`.${BOT_CONFIG.BYBIT_INTERVALS[0]}.`))
            onBybitClosedImCandle(res);
        }
    },

    message: (message) => {
        console.log("🚀 ~ message:", message)
    },
    open: () => {
        console.info('✅ WebSocket connected to Bybit Kline stream');
    },
    response: (data) => {
        if (data.op === 'subscribe') {
            console.info('✅ Subscribed to Kline stream', { requestId: data.req_id });
        }
    },
    error: (error: Error) => {
        console.error('WebSocket error', { error: error.message });
    },
    close: () => {
        console.warn('WebSocket connection closed');
    }
};
/**
 * Initializes WebSocket connection for Kline data
 */
export function initializeWebSocket(eventHandlers: { [key: string]: (...args: unknown[]) => void }): WebsocketClient {
    wsClient = new WebsocketClient({ testnet: false });
    // Set up event handlers
    Object.entries(eventHandlers).forEach(([event, handler]) => {
        //@ts-expect-error event type not defined
        wsClient?.on(event, handler);
    });

    return wsClient;
}
export async function getSymbols(key?: "symbols" | "binance_sym", backTesting?: boolean, minimal?: boolean): Promise<TickerData[]> {
    if (backTesting) {
        const symbols = await ReadJsonFile(key) as string[]
        monitoredBybitSymbols = minimal ? symbols.slice(0, 50) : symbols
        console.log("🚀 ~ getSymbols ~ monitoredBybitSymbols:", monitoredBybitSymbols)
        return
    }
    const minVolume = BOT_CONFIG.MINIMUM_VOLUME
    const limit = BOT_CONFIG.MAX_MONITORED_SYMBOLS
    try {
        console.info(`Fetching symbols with volume > $${minVolume.toLocaleString()}...`);


        const response = await restClient.getTickers({
            category: 'linear',
        });

        if (response.retCode !== 0) {
            throw new Error(`API Error: ${response.retMsg}`);
        }
        const stableCoins = ["USDPUSDT", "USDCUSDT", "ZECUSDT", "RLUSDUSDT", "USDDUSDT", "USDTBUSDT", "DAIUSDT", "USDCUSDT", "USDEUSDT", "BUSDT", "PYUSDT", "GUSDT", "FDUSDT", "TUSDT"]

        // Filter and process symbols based on criterias
        const symbolData = response.result.list
            .map(ticker => ({
                symbol: ticker.symbol,
                lastPrice: parseFloat(ticker.lastPrice),
                priceChange24h: parseFloat(ticker.price24hPcnt) * 100,
                volume24h: parseFloat(ticker.volume24h),
                turnover24h: parseFloat(ticker.turnover24h || '0')
            }))
            .sort((a, b) => b.turnover24h - a.turnover24h) // Sort by volume descending
            .slice(0, limit)


        highVolumeBybitSymbols = symbolData
            .filter(ticker => {
                const volume = ticker.turnover24h;
                return volume >= minVolume
                    && ticker.lastPrice
                    && !stableCoins.includes(ticker.symbol);
            })
            .map(e => e.symbol)


        monitoredBybitSymbols = symbolData
            .filter(ticker => {
                return ticker.lastPrice
                    && !stableCoins.includes(ticker.symbol);
            })
            .map(e => e.symbol)


        console.log("🚀 ~ getSymbols ~ monitoredBybitSymbols:", monitoredBybitSymbols.length)


    } catch (error) {
        console.log("🚀 ~ getSymbols ~ error:", error)
        return [];
    }
}


export async function loadBybitCoinsInstruments() {
    try {
        const res = await restClient.getInstrumentsInfo({ category: "spot" });
        const map: typeof BybitInstruments = {};
        for (const instrument of res.result.list) {
            const { lotSizeFilter: { basePrecision, maxOrderQty, minOrderQty, minOrderAmt, maxOrderAmt, quotePrecision }, priceFilter: { tickSize }, } = instrument

            map[instrument.symbol] = {
                minOrderAmt: +minOrderAmt,
                maxOrderAmt: +maxOrderAmt,
                maxOrderQty: +maxOrderQty,
                minOrderQty: +minOrderQty,
                basePrecision: +basePrecision,
                tickSize: +tickSize,
                quotePrecision: +quotePrecision
            }
        }
        BybitInstruments = map;
        return !!map
    } catch (error) {
        console.log("🚀 ~ loadCoinsInstruments ~ error:", error)
        await traderBoy().send(`error at loadCoinsInstruments ${error}`)
        process.exit(1)
    }
}


export async function GetBybitKlineHistory(
    options?: {
        interval: Intervals
        limit?: number,
        symbols?: string[],
        UnConfirmed?: boolean,
        omitIndicators?: boolean,
        debug?: boolean,
        tag?: string,
        backTest?: {
            end: number,
            History: InstrumentsState[],
            mutateKline?: boolean
        }

    }) {



    try {
        const S = options?.symbols || monitoredBybitSymbols

        const run = createRateLimitedRunner(5, 10, 750);

        async function processSymbol(symbol: string) {

            try {
                const millisecondsInterval = IntervalToMinutes(options.interval) * 1000 * 60
                // console.log("🚀 ~ processSymbol ~ millisecondsInterval:", millisecondsInterval)



                const limit = options?.limit
                    ? options.limit + 2
                    : options.interval === BOT_CONFIG.BYBIT_INTERVALS[0] ? BOT_CONFIG.LIMIT_HISTORY + 2 : BOT_CONFIG.MAX_INDICATOR_PERIOD + 2

                const response = await restClient.getKline({
                    symbol,
                    category: "spot",
                    limit: /* options.interval === BOT_CONFIG.BYBIT_INTERVALS[0] ? 500 : */ limit,
                    interval: options.interval,
                    ...(options?.backTest && { end: options?.backTest?.end }),
                })
                const candlesList = response?.result.list


                if (
                    response.retCode !== 0
                    || !candlesList
                    || candlesList.length < limit - 2
                    || +candlesList[0][0] + (2 * millisecondsInterval) < (+options?.backTest?.end || Date.now())

                ) {
                    monitoredBybitSymbols = monitoredBybitSymbols.filter(s => s !== symbol)
                    return
                }


                if (!options?.UnConfirmed) candlesList?.shift()

                const key = getKey(symbol, options.interval, options?.tag)

                if (options?.debug)
                    console.log("🚀 ~ f ~ candlesList:", candlesList?.length, key)


                const klines = candlesList.map(k => ({
                    t: parseFloat(k[0]),
                    o: parseFloat(k[1]),
                    h: parseFloat(k[2]),
                    l: parseFloat(k[3]),
                    c: parseFloat(k[4]),
                    v: parseFloat(k[5]),
                    // turnover: parseFloat(k[6]),
                })).reverse()




                if (options?.backTest?.mutateKline) {

                    const lastHFHistory = klines[klines.length - 1]
                    const LFHistory = options.backTest.History
                    const numberOfCandles = (+options.backTest.end - +lastHFHistory.t) / (+BOT_CONFIG.BACK_TEST_INTERVAL * 1000 * 60)
                    // console.log("🚀 ~ processSymbol ~ options.backTest.History:", options.backTest.History)

                    klines[klines.length - 1].l = Math.min(...LFHistory.slice(-numberOfCandles).map(c => c.k.l))
                    klines[klines.length - 1].h = Math.max(...LFHistory.slice(-numberOfCandles).map(c => c.k.h))
                    klines[klines.length - 1].c = LFHistory[LFHistory.length - 1].k.c


                }


                klines.forEach(kline => {
                    updateHistory(key, kline, { limit, omitIndicators: options?.omitIndicators })
                })





            } catch (error) {
                console.log("🚀 ~ bybit ~ error: 2", error)

            }
            return
        }


        // Process each slice sequentially, but limit concurrency *inside* each slice
        await Promise.allSettled(
            S.map(symbol => run(() => processSymbol(symbol)))
        );


    } catch (error) {
        console.error("🚀 ~ getVolumeFromClient ~ error:", error?.message)
        await traderBoy().send(`error: at get kline history ${JSON.stringify(error?.message)}`)
    }
}

export async function GetKlineHistoryForTest(interval: Intervals, symbols: string[],
    options?: {
        omitIndicators?: boolean
        start?: number,
        end?: number,
    }) {



    try {
        // const slices = sliceIntoChunks(S, 5).filter(e => e && e.length)

        const run = createRateLimitedRunner(5, 10, 750);
        // await f(S)
        async function processSymbol(symbol: string) {

            try {


                const [newer, older, oldest] = await Promise.all([
                    restClient.getKline({
                        symbol,
                        category: "spot",
                        limit: 1000,
                        interval,
                        ...(options?.end && { end: options?.end }),
                    }),
                    restClient.getKline({
                        symbol,
                        category: "spot",
                        limit: 1000,
                        interval,
                        ...(options?.end && { end: options?.end - +interval * 60 * 1000 * 1000 }),
                    }),
                    restClient.getKline({
                        symbol,
                        category: "spot",
                        limit: 1000,
                        interval,
                        ...(options?.end && { end: options?.end - +interval * 60 * 1000 * 1000 * 2 }),
                    }),
                ])

                const responseOldest = oldest.result.list.reverse()
                const responseOlder = older.result.list.reverse()
                const responseNewer = newer.result.list.reverse()


                if (responseNewer.length)//@ts-expect-error nothing matters
                    if (!responseOlder.length) responseOlder[0] = [(+responseNewer[0]?.[0] - +interval * 60 * 1000).toString()]
                if (responseOlder.length)//@ts-expect-error nothing matters
                    if (!responseOldest.length) responseOldest[0] = [(+responseOlder[0]?.[0] - +interval * 60 * 1000).toString()]

                if (
                    newer.retCode !== 0
                    || older.retCode !== 0
                    || oldest.retCode !== 0
                    || !(+responseOlder[responseOlder.length - 1]?.[0] + +interval * 60 * 1000 === +responseNewer[0]?.[0])
                    || !(+responseOldest[responseOldest.length - 1]?.[0] + +interval * 60 * 1000 === +responseOlder[0]?.[0])
                ) {
                    console.log(symbol, responseOldest.length, responseOlder.length, responseNewer.length)
                } else {

                    const candlesList = responseOldest.concat(responseOlder.concat(responseNewer))

                    const key = getKey(symbol, interval)


                    const klines = candlesList.map(k => ({
                        t: parseFloat(k[0]) + IntervalToMinutes(interval) - 1,
                        o: parseFloat(k[1]),
                        h: parseFloat(k[2]),
                        l: parseFloat(k[3]),
                        c: parseFloat(k[4]),
                        v: parseFloat(k[5]),
                        // turnover: parseFloat(k[6]),
                    })).filter((e) => e.c)

                    klines.forEach(kline => {
                        updateHistory(key, kline, { limit: 3000, backTest: true, omitIndicators: options.omitIndicators })
                    })


                }



            } catch (error) {
                console.log("🚀 ~ bybit ~ error: test", error?.message)

            }
            return
        }


        // Process each slice sequentially, but limit concurrency *inside* each slice

        await Promise.allSettled(
            symbols.map(symbol => run(() => processSymbol(symbol)))
        );


    } catch (error) {
        console.error("🚀 ~ getVolumeFromClient ~ error:", error?.message)
        await traderBoy().send(`error: at get kline history ${JSON.stringify(error?.message)}`)
    }
}



export async function subscribeToTickers(symbols: string[]) {
    console.log("🚀 ~ subscribeToTickers ~ symbols:", symbols)
    if (!wsClient || !symbols.length) return false;

    try {
        const topics = symbols.map(symbol => `tickers.${symbol}`);
        wsClient.subscribeV5(topics, 'spot');
        console.log(`Subscribed to tickers ${symbols.length} symbols`);
        return true;
    } catch (error) {
        await traderBoy().send(`subscribeToTickers error: ${(error as Error).message}`);
        return false;
    }
}

export async function unsubscribeFromTickers(symbols: string[]) {
    if (!wsClient || !symbols.length) return false;

    try {
        const topics = symbols.map(symbol => `tickers.${symbol}`);
        await wsClient.unsubscribeV5(topics, 'spot')[0]
        console.log(`unSubscribed from ${symbols.length} tickers`);
        return true;
    } catch (error) {
        console.error('Subscription error:', (error as Error).message);
        return false;
    }
}
/**
 * Subscribes to Kline updates for symbols
 */
export function subscribeToKlines(symbols: string[], interval: string): boolean {
    if (!wsClient || !symbols.length) return false;


    try {
        const topics = symbols.map(symbol => `kline.${interval}.${symbol}`);
        wsClient.subscribeV5(topics, 'spot');
        console.info(`Subscribed to ${symbols.length} Kline streams`);
        return true;
    } catch (error) {
        console.error('Kline subscription error:', (error as Error).message);
        return false;
    }
}

/**
 * Unsubscribes from Kline updates
 */
export function unsubscribeFromKlines(symbols: string[] | "all", interval: string): boolean {
    if (!wsClient) return false;
    if (symbols === "all") {
        wsClient.unsubscribeV5(monitoredBybitSymbols, 'spot');
        return true
    }


    try {
        const topics = (symbols as string[]).map(symbol => `kline.${interval}.${symbol}`);
        wsClient.unsubscribeV5(topics, 'spot');

        // console.info(`Unsubscribed from ${symbols.length} Kline streams`);
        return true;
    } catch (error) {
        console.error('Kline unsubscription error:', (error as Error).message);
        return false;
    }
}

/**
 * Closes WebSocket connection
 */
export function closeWebSocket(): void {
    if (wsClient) {
        wsClient.closeAll();
        wsClient = null;
    }
    if (PrivateWsClient) {
        PrivateWsClient.closeAll();
    }
    console.info('WebSocket connection closed');
}



export function subscribeToPublicTrade(symbols: string[]) {
    if (!wsClient) return false;

    try {

        const topics = (symbols as string[]).map(symbol => `publicTrade.${symbol}`);

        wsClient.subscribeV5(topics, 'spot');
        console.info(`Subscribed to ${JSON.stringify(symbols)} PublicTrade stream`);
        return true;
    } catch (error) {
        console.error('Kline subscription error:', (error as Error).message);
        return false;
    }
}
export async function unsubscribeFromPublicTrade(symbols: string[]) {
    if (!wsClient) return false;

    try {
        const topics = (symbols as string[]).map(symbol => `publicTrade.${symbol}`);

        wsClient.unsubscribeV5(topics, 'spot');
        console.info(` ${JSON.stringify(symbols)} unSubscribed from  publicTrade stream`);
        return true;
    } catch (error) {
        console.error('Kline unsubscription error:', (error as Error).message);
        return false;
    }
}