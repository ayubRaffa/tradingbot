/**
 * API client for Bybit Kline data
 */

import { BInterval, getKey, ReadJsonFile } from '../utils';
import { traderBoy } from '../alerts/telegram';
import { onClosed1mCandle } from 'Handlers';
import { WebsocketClient, MainClient, KlineInterval } from 'binance';
import { BOT_CONFIG } from 'config';
import { Intervals, IntervalsBinance } from '../types'
import { updateHistory } from 'candles_Process';
import { handleBinanceTickers, PrivateWsClient } from './trades/trading';
export let instruments: Record<string, {
    tickSize: number;
    stepSize: number;
}>

export let monitoredSymbols: string[] = [];
// export function updateMonitoredSymbol(newList: string[]) { monitoredSymbols = newList }

let wsClient: WebsocketClient = null

export const restClient = new MainClient({ testnet: false });

/**
 * WebSocket event handlers
 */
// let processTicker = true
export const wsEventHandlers = {
    update: async (res) => {
        console.log("🚀 ~ res:", res)
        if (res.topic.startsWith("kline")) {
            // if (processTicker) {
            //     processTicker = false
            await handleBinanceTickers(res)
            // processTicker = true
            // }
            if ((/1m/).test(res.topic))
                onClosed1mCandle(res, "Binance");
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
    },
    formattedMessage: (data) => {
        console.log('formattedMessage: ', data);
    },
    exception: (data) => {
        console.log('ws saw error ', data?.wsKey);
    },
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
export async function getSymbols(backTesting?: boolean, minimal?: boolean) {
    if (backTesting) {
        const symbols = await ReadJsonFile("symbols") as string[]
        monitoredSymbols = minimal ? symbols.slice(51, 100) : symbols
        console.log("🚀 ~ getSymbols ~ monitoredSymbols:", monitoredSymbols)
        return
    }
    const minVolume = BOT_CONFIG.MINIMUM_VOLUME
    const limit = BOT_CONFIG.MAX_MONITORED_SYMBOLS
    try {
        console.info(`Fetching symbols with volume > $${minVolume.toLocaleString()}...`);


        const response = await restClient.get24hrChangeStatistics({});

        // if (response.retCode !== 0) {
        //     throw new Error(`API Error: ${response.retMsg}`);
        // }
        const stableCoins = ["RLUSDUSDT", "USDDUSDT", "USDTBUSDT", "DAIUSDT", "USDCUSDT", "USDEUSDT", "BUSDT", "PYUSDT", "GUSDT", "FDUSDT", "TUSDT"]

        // Filter and process symbols based on criterias
        const symbolData = response
            .filter(ticker => {
                const volume = parseFloat(ticker.quoteVolume || '0');
                return volume >= minVolume
                    && ticker.lastPrice
                    && !stableCoins.includes(ticker.symbol);
            })
            .map(ticker => ({
                symbol: ticker.symbol,
                lastPrice: parseFloat(ticker.lastPrice),
                quoteVolume: parseFloat(ticker.quoteVolume || '0')
            }))
            .sort((a, b) => b.quoteVolume - a.quoteVolume) // Sort by volume descending
            .slice(0, limit);

        monitoredSymbols = symbolData.map(e => e.symbol)
        console.log("🚀 ~ getSymbols ~ monitoredSymbols:", monitoredSymbols.length)


    } catch (error) {
        console.log("🚀 ~ getSymbols ~ error:", error)
        return [];
    }
}


export async function loadCoinsInstruments() {
    try {
        const { symbols } = await restClient.getExchangeInfo()
        instruments = {}
        symbols.map((e) => {
            instruments[e.symbol] = {
                stepSize: +e.filters.find((e) => e.filterType === "LOT_SIZE").stepSize,
                tickSize: +e.filters.find((e) => e.filterType === "PRICE_FILTER").tickSize,
            }
        })
    } catch (error) {
        console.log("🚀 ~ loadCoinsInstruments ~ error:", error)
        await traderBoy().send(`error at loadCoinsInstruments ${error}`)
        process.exit(1)
    }
}


export async function GetKlineHistory(
    options?: {
        interval: KlineInterval
        limit?: number,
        symbols?: string[],
        UnConfirmed?: boolean,
        omitIndicators?: boolean,
        debug?: boolean,
        end?: number,
        maxC?: number,
        tag?: string

    }) {



    try {
        const S = options?.symbols || monitoredSymbols

        // const run = limitConcurrency(options?.maxC || 2);
        for (let i = 0; i < S.length; i++) {
            const symbol = S[i];
            await processSymbol(symbol)
        }
        async function processSymbol(symbol: string) {

            try {

                const limit = options?.limit ? options.limit + 2 : BOT_CONFIG.LIMIT_HISTORY + 2

                const response = await restClient.getKlines({
                    symbol,
                    limit,
                    interval: options.interval,
                    // ...(options?.end && { end: options?.end }),
                })



                if (
                    response.length < limit - 2
                ) {
                    monitoredSymbols = monitoredSymbols.filter(s => s !== symbol)
                } else {

                    // console.log(response.slice(-3).map((e) => new Date(e[6])))

                    if (!options?.UnConfirmed) response?.pop()

                    const key = getKey(symbol, options.interval, options?.tag)

                    if (options?.debug)
                        console.log("🚀 ~ f ~ response:", response?.length, key)


                    const klines = response.map(k => ({
                        t: k[6],
                        o: +k[1],
                        h: +k[2],
                        l: +k[3],
                        c: +k[4],
                        v: +k[5]
                    }))
                    // .reverse()



                    klines.forEach(kline => {
                        updateHistory(key, kline, { limit, omitIndicators: options?.omitIndicators })
                    })

                }



            } catch (error) {
                console.log("🚀 ~ f ~ error: 2", error)

            }
            return
        }


        // Process each slice sequentially, but limit concurrency *inside* each slice

        // await Promise.allSettled(
        //     S.map(symbol => run(() => processSymbol(symbol)))
        // );


    } catch (error) {
        console.error("🚀 ~ getVolumeFromClient ~ error:", error?.message)
        await traderBoy().send(`error: at get kline history ${JSON.stringify(error?.message)}`)
    }
}

// export async function GetKlineHistoryForTest(interval: Intervals,
//     options?: {
//         symbols?: string[],
//         start?: number,
//         end?: number,
//     }) {



//     try {
//         const S = options?.symbols || monitoredSymbols
//         // const slices = sliceIntoChunks(S, 5).filter(e => e && e.length)

//         const run = limitConcurrency(8);
//         // await f(S)
//         async function processSymbol(symbol: string) {

//             try {


//                 // if (assetStore.has(getKey(symbol, interval))) {
//                 //     console.error("🚀 ~ f ~ assetStore: ", symbol)
//                 //     return
//                 // }



//                 const [newer, older, oldest] = await Promise.all([
//                     restClient.getKline({
//                         symbol,
//                         category: "spot",
//                         limit: 1000,
//                         interval,
//                         ...(options?.end && { end: options?.end }),
//                     }),
//                     restClient.getKline({
//                         symbol,
//                         category: "spot",
//                         limit: 1000,
//                         interval,
//                         ...(options?.end && { end: options?.end - +interval * 60 * 1000 * 1000 }),
//                     }),
//                     restClient.getKline({
//                         symbol,
//                         category: "spot",
//                         limit: 1000,
//                         interval,
//                         ...(options?.end && { end: options?.end - +interval * 60 * 1000 * 1000 * 2 }),
//                     }),
//                 ])

//                 const responseOldest = oldest.result.list.reverse()
//                 const responseOlder = older.result.list.reverse()
//                 const responseNewer = newer.result.list.reverse()


//                 if (responseNewer.length)//@ts-expect-error nothing matters
//                     if (!responseOlder.length) responseOlder[0] = [(+responseNewer[0]?.[0] - +interval * 60 * 1000).toString()]
//                 if (responseOlder.length)//@ts-expect-error nothing matters
//                     if (!responseOldest.length) responseOldest[0] = [(+responseOlder[0]?.[0] - +interval * 60 * 1000).toString()]

//                 if (
//                     newer.retCode !== 0
//                     || older.retCode !== 0
//                     || oldest.retCode !== 0
//                     || !(+responseOlder[responseOlder.length - 1]?.[0] + +interval * 60 * 1000 === +responseNewer[0]?.[0])
//                     || !(+responseOldest[responseOldest.length - 1]?.[0] + +interval * 60 * 1000 === +responseOlder[0]?.[0])
//                 ) {
//                     console.log(symbol, responseOldest.length, responseOlder.length, responseNewer.length)
//                 } else {

//                     const candlesList = responseOldest.concat(responseOlder.concat(responseNewer))

//                     const key = getKey(symbol, interval)


//                     const klines = candlesList.map(k => ({
//                         t: parseFloat(k[0]),
//                         o: parseFloat(k[1]),
//                         h: parseFloat(k[2]),
//                         l: parseFloat(k[3]),
//                         c: parseFloat(k[4]),
//                         v: parseFloat(k[5]),
//                         // turnover: parseFloat(k[6]),
//                     })).filter((e) => e.c)

//                     klines.forEach(kline => {
//                         updateHistory(key, kline, { limit: 3000, backTest: true })
//                     })


//                 }



//             } catch (error) {
//                 console.log("🚀 ~ f ~ error: 2", error?.message)

//             }
//             return
//         }


//         // Process each slice sequentially, but limit concurrency *inside* each slice

//         await Promise.allSettled(
//             S.map(symbol => run(() => processSymbol(symbol)))
//         );


//     } catch (error) {
//         console.error("🚀 ~ getVolumeFromClient ~ error:", error?.message)
//         await traderBoy().send(`error: at get kline history ${JSON.stringify(error?.message)}`)
//     }
// }



// export async function subscribeToTickers(symbols: string[]) {
//     console.log("🚀 ~ subscribeToTickers ~ symbols:", symbols)
//     if (!wsClient || !symbols.length) return false;

//     try {
//         const topics = symbols.map(symbol => `tickers.${symbol}`);
//         wsClient.subscribeV5(topics, 'spot');
//         console.log(`Subscribed to tickers ${symbols.length} symbols`);
//         return true;
//     } catch (error) {
//         await traderBoy().send(`subscribeToTickers error: ${(error as Error).message}`);
//         return false;
//     }
// }

// export async function unsubscribeFromTickers(symbols: string[]) {
//     if (!wsClient || !symbols.length) return false;

//     try {
//         const topics = symbols.map(symbol => `tickers.${symbol}`);
//         await wsClient.unsubscribeV5(topics, 'spot')[0]
//         console.log(`unSubscribed from ${symbols.length} tickers`);
//         return true;
//     } catch (error) {
//         console.error('Subscription error:', (error as Error).message);
//         return false;
//     }
// }
/**
 * Subscribes to Kline updates for symbols
 */
export function subscribeToKlinesBinance(symbols: string[], interval: Intervals): boolean {
    if (!wsClient || !symbols.length) return false;


    try {
        const topics = (symbols as string[]).map(symbol => `${symbol}@kline_${BInterval(interval)}`);
        wsClient.subscribe(topics, "main");
        // for (let i = 0; i < symbols.length; i++) {
        //     const s = symbols[i];
        // }
        console.info(`Subscribed to ${symbols.length} Kline streams`);
        return true;
    } catch (error) {
        console.error('Kline subscription error:', (error as Error).message);
        return false;
    }
}
export function unsubscribeFromKlinesBinance(symbols: string[], interval: Intervals): boolean {
    if (!wsClient || !symbols.length) return false;


    try {
        const topics = (symbols as string[]).map(symbol => `${symbol}@kline_${BInterval(interval)}`);
        wsClient.unsubscribe(topics, "main");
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
// export function unsubscribeFromKlinesssss(symbols: string[] | "all", interval: string): boolean {
//     if (!wsClient) return false;
//     if (symbols === "all") {
//         wsClient.unsubscribeV5(monitoredSymbols, 'spot');
//         return true
//     }


//     try {
//         const topics = (symbols as string[]).map(symbol => `kline.${interval}.${symbol}`);
//         wsClient.unsubscribeV5(topics, 'spot');

//         // console.info(`Unsubscribed from ${symbols.length} Kline streams`);
//         return true;
//     } catch (error) {
//         console.error('Kline unsubscription error:', (error as Error).message);
//         return false;
//     }
// }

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



// export function subscribeToPublicTrade(symbols: string[]) {
//     if (!wsClient) return false;

//     try {

//         const topics = (symbols as string[]).map(symbol => `publicTrade.${symbol}`);

//         wsClient.subscribeV5(topics, 'spot');
//         console.info(`Subscribed to ${JSON.stringify(symbols)} PublicTrade stream`);
//         return true;
//     } catch (error) {
//         console.error('Kline subscription error:', (error as Error).message);
//         return false;
//     }
// }
// export async function unsubscribeFromPublicTrade(symbols: string[]) {
//     if (!wsClient) return false;

//     try {
//         const topics = (symbols as string[]).map(symbol => `publicTrade.${symbol}`);

//         wsClient.unsubscribeV5(topics, 'spot');
//         console.info(` ${JSON.stringify(symbols)} unSubscribed from  publicTrade stream`);
//         return true;
//     } catch (error) {
//         console.error('Kline unsubscription error:', (error as Error).message);
//         return false;
//     }
// }