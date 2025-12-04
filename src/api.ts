/**
 * API client for Bybit Kline data
 */

import { WebsocketClient, RestClientV5, OHLCVKlineV5 } from 'bybit-api';
import { BOT_CONFIG } from './config';
import { Intervals, OHLCVT, TickerData } from './types';
import { updateHistory } from './candles_Process';
import { getKey, limitConcurrency, ReadJsonFile, resetTimeout } from './utils';
import { traderBoy } from './alerts/telegram';
import { handleTickers, PrivateWsClient } from './trades/trading';
import { handleKlineUpdate } from './Handlers';
import { handlePublicTrade2 } from './trades/publictrades';

export let instruments: Record<string, { quotePrecision: number, tickSize: number, basePrecision: number, maxOrderQty: number, minOrderQty: number, minOrderAmt: number, maxOrderAmt: number }>

export let monitoredSymbols: string[] = [];
// export function updateMonitoredSymbol(newList: string[]) { monitoredSymbols = newList }


let wsClient: WebsocketClient = null

export const restClient = new RestClientV5({ testnet: false });

/**
 * WebSocket event handlers
 */
let processTicker = true
export const wsEventHandlers = {
    update: async (data) => {
        if (!data.topic) { console.log('no topic'); return };
        if (data.topic.startsWith("kline")) return handleKlineUpdate(data);
        if (data.topic.startsWith("publicTrade")) return handlePublicTrade2(data);
        if (data.topic.startsWith("tickers")) {
            resetTimeout(100, async () => {
                if (processTicker) {
                    processTicker = false
                    await handleTickers(data)
                    processTicker = true
                }
            }, true)
        };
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
export async function getSymbols(backTesting?: boolean): Promise<TickerData[]> {
    if (backTesting) {
        const symbols = await ReadJsonFile("symbols") as string[]
        console.log("🚀 ~ getSymbols ~ symbols:", symbols)
        monitoredSymbols = symbols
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
        const stableCoins = ["RLUSDUSDT", "USDDUSDT", "USDTBUSDT", "DAIUSDT", "USDCUSDT", "USDEUSDT", "BUSDT", "PYUSDT", "GUSDT", "FDUSDT", "TUSDT"]

        // Filter and process symbols based on criterias
        const symbolData = response.result.list
            .filter(ticker => {
                const volume = parseFloat(ticker.turnover24h || '0');
                return volume >= minVolume
                    && ticker.lastPrice
                    && ticker.price24hPcnt
                    && !stableCoins.includes(ticker.symbol);
            })
            .map(ticker => ({
                symbol: ticker.symbol,
                lastPrice: parseFloat(ticker.lastPrice),
                priceChange24h: parseFloat(ticker.price24hPcnt) * 100,
                volume24h: parseFloat(ticker.volume24h),
                turnover24h: parseFloat(ticker.turnover24h || '0')
            }))
            .sort((a, b) => b.turnover24h - a.turnover24h) // Sort by volume descending
            .slice(0, limit);

        monitoredSymbols = symbolData.map(e => e.symbol)
        console.log("🚀 ~ getSymbols ~ monitoredSymbols:", monitoredSymbols.length)


    } catch (error) {
        console.log("🚀 ~ getSymbols ~ error:", error)
        return [];
    }
}


export async function loadCoinsInstruments() {
    const res = await restClient.getInstrumentsInfo({ category: "spot" });
    const map: typeof instruments = {};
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
    instruments = map;
    return !!map
}


export async function GetKlineHistory(interval: Intervals,
    options?: {
        limit?: number,
        symbols?: string[],
        UnConfirmed?: boolean,
        omitIndicators?: boolean,
        debug?: boolean,
        end?: number,

    }) {



    try {
        const S = options?.symbols || monitoredSymbols
        // const slices = sliceIntoChunks(S, 5).filter(e => e && e.length)

        const run = limitConcurrency(5);
        // await f(S)
        async function processSymbol(symbol: string) {

            try {


                // if (coinsMap.has(getKey(symbol, interval))) {
                //     console.error("🚀 ~ f ~ coinsMap: ", symbol)
                //     return
                // }

                const limit = options?.limit ? options.limit + 2 : BOT_CONFIG.LIMIT_HISTORY + 2

                const response = await restClient.getKline({
                    symbol,
                    category: "spot",
                    limit,
                    interval,
                    ...(options?.end && { end: options?.end }),
                })

                const candlesList = response?.result.list


                if (
                    response.retCode !== 0
                    || !candlesList
                    || candlesList.length < limit - 2
                ) {
                    monitoredSymbols = monitoredSymbols.filter(s => s !== symbol)
                    // throw new Error(`API Error: ${response.retMsg}`);
                } else {

                    if (!options?.UnConfirmed) candlesList?.shift()
                    // console.log("🚀 ~ f ~ candlesList:", candlesList?.length, symbol)

                    const klineData = (k: OHLCVKlineV5): OHLCVT => ({
                        t: parseFloat(k[0]),
                        o: parseFloat(k[1]),
                        h: parseFloat(k[2]),
                        l: parseFloat(k[3]),
                        c: parseFloat(k[4]),
                        v: parseFloat(k[5]),
                        // turnover: parseFloat(k[6]),
                        // confirm: true,
                    })

                    const key = getKey(symbol, interval)

                    // if (options?.debug)
                    // console.log("🚀 ~ f ~ candlesList:", candlesList?.length, symbol)


                    const klines = candlesList.map(k => klineData(k)).reverse()


                    // if (klines[klines.length - 1].t  !== Date.now() - ) {
                    //     console.log("🚀 ~ processSymbol ~ Date.now() - 1000 * 60 * 60:", new Date(Date.now() - 1000 * 60 * 60))
                    //     console.log("🚀 ~ processSymbol ~ klines[klines.length - 1].t:", new Date(klines[klines.length - 1].t))
                    //     console.count("first")
                    // }

                    //todo  // if (!isNoisyMarket(klines)) {
                    klines.forEach(kline => {
                        updateHistory(key, kline, { limit, omitIndicators: options?.omitIndicators })
                    })
                    // console.log("🚀 ~ f ~ candlesList:", candlesList?.length, symbol)

                    // }        else {
                    // updateMonitoredSymbol(monitoredSymbols.filter(s => s !== key))
                    // }

                }



            } catch (error) {
                console.log("🚀 ~ f ~ error: 2", error)

            }
            return
        }


        // Process each slice sequentially, but limit concurrency *inside* each slice

        await Promise.allSettled(
            S.map(symbol => run(() => processSymbol(symbol)))
        );


    } catch (error) {
        console.error("🚀 ~ getVolumeFromClient ~ error:", error)
        await traderBoy().send(`error: at get kline history ${JSON.stringify(error?.message)}`)
    }
}

export async function GetKlineHistoryForTest(interval: Intervals,
    options?: {
        symbols?: string[],
        start?: number,
        end?: number,
    }) {



    try {
        const S = options?.symbols || monitoredSymbols
        // const slices = sliceIntoChunks(S, 5).filter(e => e && e.length)

        const run = limitConcurrency(8);
        // await f(S)
        async function processSymbol(symbol: string) {

            try {


                // if (coinsMap.has(getKey(symbol, interval))) {
                //     console.error("🚀 ~ f ~ coinsMap: ", symbol)
                //     return
                // }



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
                        ...(options?.end && { end: options?.end - +BOT_CONFIG.KLINE_INTERVAL * 60 * 1000 * 1000 }),
                    }),
                    restClient.getKline({
                        symbol,
                        category: "spot",
                        limit: 1000,
                        interval,
                        ...(options?.end && { end: options?.end - +BOT_CONFIG.KLINE_INTERVAL * 60 * 1000 * 1000 * 2 }),
                    }),
                ])

                const responseOldest = oldest.result.list.reverse()
                const responseOlder = older.result.list.reverse()
                const responseNewer = newer.result.list.reverse()


                // if (options?.debug) {
                //   console.log("🚀 ~ f ~ candlesList:", candlesList?.length, symbol)
                // }

                if (
                    newer.retCode !== 0
                    || older.retCode !== 0
                    || oldest.retCode !== 0
                    || !(+responseOlder[responseOlder.length - 1][0] + +interval * 60 * 1000 === +responseNewer[0][0])
                    || !(+responseOldest[responseOldest.length - 1][0] + +interval * 60 * 1000 === +responseOlder[0][0])
                ) {
                    console.log(symbol, responseOldest.length, responseOlder.length, responseNewer.length)
                    // process.exit()
                    monitoredSymbols = monitoredSymbols.filter(s => s !== symbol)
                    // throw new Error(`API Error: ${response.retMsg}`);
                } else {

                    const candlesList = responseOldest.concat(responseOlder.concat(responseNewer))

                    // if (!options?.UnConfirmed) candlesList?.slice(1)

                    // const klineData = (k: OHLCVKlineV5): OHLCVT => ({
                    //     t: parseFloat(k[0]),
                    //     o: parseFloat(k[1]),
                    //     h: parseFloat(k[2]),
                    //     l: parseFloat(k[3]),
                    //     c: parseFloat(k[4]),
                    //     v: parseFloat(k[5]),
                    //     // turnover: parseFloat(k[6]),
                    //     // confirm: true,
                    // })

                    const key = getKey(symbol, interval)

                    // if (options?.debug)
                    // console.log("🚀 ~ f ~ candlesList:", candlesList?.length, symbol)


                    const klines = candlesList.map(k => ({
                        t: parseFloat(k[0]),
                        o: parseFloat(k[1]),
                        h: parseFloat(k[2]),
                        l: parseFloat(k[3]),
                        c: parseFloat(k[4]),
                        v: parseFloat(k[5]),
                        // turnover: parseFloat(k[6]),
                        // confirm: true,
                    }))
                    //todo  // if (!isNoisyMarket(klines)) {
                    klines.forEach(kline => {
                        updateHistory(key, kline, { limit: 3000, backTest: true })
                    })
                    // console.log("🚀 ~ f ~ candlesList:", candlesList?.length, symbol)

                    // }        else {
                    // updateMonitoredSymbol(monitoredSymbols.filter(s => s !== key))
                    // }

                }



            } catch (error) {
                console.log("🚀 ~ f ~ error: 2", error)

            }
            return
        }


        // Process each slice sequentially, but limit concurrency *inside* each slice

        await Promise.allSettled(
            S.map(symbol => run(() => processSymbol(symbol)))
        );


    } catch (error) {
        console.error("🚀 ~ getVolumeFromClient ~ error:", error)
        await traderBoy().send(`error: at get kline history ${JSON.stringify(error?.message)}`)
    }
}



export async function
    subscribeToTickers(symbols: string[]) {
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
export function subscribeToKlines(symbols: string[]): boolean {
    if (!wsClient || !symbols.length) return false;

    const interval = BOT_CONFIG.KLINE_INTERVAL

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
export function unsubscribeFromKlines(symbols: string[] | "all",): boolean {
    if (!wsClient) return false;
    if (symbols === "all") {
        wsClient.unsubscribeV5(monitoredSymbols, 'spot');
        return true
    }

    const interval = BOT_CONFIG.KLINE_INTERVAL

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