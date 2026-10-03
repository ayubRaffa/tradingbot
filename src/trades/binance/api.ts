/**
 * API client for binance Kline data
 */

import { addObjectToFile, createRateLimitedRunner, getKey, IntervalToMinutes, ReadJsonFile } from '../../utils';
import { traderBoy } from '../../alerts/telegram';
import { onBinanceClosedImCandle } from 'Handlers';
import { WebsocketClient, MainClient, KlineInterval } from 'binance';
import { BOT_CONFIG } from 'config';
import { updateHistory } from 'candles_Process';
import { handleBinanceTickers } from './trading';
import { InstrumentsState, IntervalsBinance } from '../../types';



export let BinanceInstruments: Record<string, {
    quotePrecision: number
    tickSize: number;
    stepSize: number;
    askMultiplierUp: number,
    askMultiplierDown: number
}>

export let monitoredBinanceSymbols: string[] = [];
export let highVolumeBinanceSymbols: string[] = [];
// export function updateMonitoredSymbol(newList: string[]) { monitoredSymbols = newList }

let wsClient: WebsocketClient = null
let wsClient2: WebsocketClient = null

export const restClient = new MainClient();

/**
 * WebSocket event handlers
 */
let isProcessing = false
export const wsEventHandlers = {
    update: async (res) => {
        console.log("🚀 ~ res update:", res)
    },
    message: async (res) => {
        if (res.e === "kline") {
            if (isProcessing) return;
            isProcessing = true;
            try {
                await handleBinanceTickers(res);
            } finally {
                isProcessing = false;
            }
            onBinanceClosedImCandle(res);
            // if (res.k.i !== BOT_CONFIG.BINANCE_INTERVALS[0]) {
            //     await traderBoy().send('res.k.i !== BOT_CONFIG.BINANCE_INTERVALS[0]')
            //     process.exit()
            // }
        }
    },
    open: () => {
        console.info('✅ WebSocket connected to binance Kline stream');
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
    wsClient = new WebsocketClient();
    wsClient2 = new WebsocketClient();
    // Set up event handlers
    Object.entries(eventHandlers).forEach(([event, handler]) => {
        //@ts-expect-error event type not defined
        wsClient?.on(event, handler);
        //@ts-expect-error event type not defined
        wsClient2?.on(event, handler);
    });

    return wsClient;
}

// process.on("uncaughtException", (err) => {
//     console.error("Unhandled exception:", err);
// });

// process.on("unhandledRejection", (reason) => {
//     console.error("Unhandled rejection:", reason);
// });
export async function filterBinanceSymbols() {

    const minVolume = BOT_CONFIG.MINIMUM_VOLUME
    try {
        console.info(`Fetching symbols with volume > $${minVolume.toLocaleString()}...`);


        const response = await restClient.get24hrChangeStatistics({ symbols: monitoredBinanceSymbols });

        // if (response.retCode !== 0) {
        //     throw new Error(`API Error: ${response.retMsg}`);
        // }
        const blacklist = ["BTTCUSDT", "USD1USDT", "USDPUSDT", "USDCUSDT", "SHIBUSDT", "RLUSDUSDT", "USDDUSDT", "USDTBUSDT", "DAIUSDT", "USDCUSDT", "USDEUSDT", "BUSDT", "PYUSDT", "GUSDT", "FDUSDT", "TUSDT"]

        // Filter and process symbols based on criterias
        // console.log("🚀 ~ getSymbols ~ response:", response)
        const symbolData = response
            .map(ticker => ({
                symbol: ticker.symbol,
                lastPrice: parseFloat(ticker.lastPrice),
                quoteVolume: parseFloat(ticker.quoteVolume || '0')
            }))
            .sort((a, b) => b.quoteVolume - a.quoteVolume) // Sort by volume descending

        highVolumeBinanceSymbols = symbolData
            .filter(ticker => {
                return ticker.quoteVolume >= minVolume
                    && ticker.lastPrice
                    && !blacklist.includes(ticker.symbol);
            })
            .map(e => e.symbol)



        monitoredBinanceSymbols = symbolData
            .filter(ticker => {
                // return ticker.lastPrice
                //     && !blacklist.includes(ticker.symbol);
                return ticker.quoteVolume >= minVolume
                    && ticker.lastPrice
                    && !blacklist.includes(ticker.symbol);
            })
            .map(e => e.symbol)

        console.log("🚀 ~ getSymbols ~ monitoredBinanceSymbols:", monitoredBinanceSymbols.length)
        // await addObjectToFile( "binance_sym", monitoredBinanceSymbols)

    } catch (error) {
        console.log("🚀 ~ getSymbols ~ error:", error)
        return [];
    }
}


export async function loadBinanceCoinsInstruments() {
    try {
        const { symbols } = await restClient.getExchangeInfo()
        monitoredBinanceSymbols = symbols
            .filter((s) => s.status === "TRADING" && s.quoteAsset === "USDT")
            .map((s) => s.symbol);
        BinanceInstruments = {}
        symbols.map((e) => {
            BinanceInstruments[e.symbol] = {
                quotePrecision: e.quotePrecision,
                askMultiplierUp: +e.filters.find((e) => e.filterType === "PERCENT_PRICE_BY_SIDE").askMultiplierUp,
                askMultiplierDown: + e.filters.find((e) => e.filterType === "PERCENT_PRICE_BY_SIDE").askMultiplierDown,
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

export async function GetBinanceKlineHistoryForTest(interval: IntervalsBinance, symbols: string[],
    options?: {
        omitIndicators?: boolean
        start?: number,
        end?: number,
        p?: number
    }) {



    try {
        // const slices = sliceIntoChunks(S, 5).filter(e => e && e.length)
        let dataAvailable = false
        const run = createRateLimitedRunner(5, 10, 500);
        if (await ReadJsonFile(`${options.p}/${interval}.BTCUSDT`))
            dataAvailable = true


        // await f(S)
        async function processSymbol(symbol: string) {

            try {


                // if (assetStore.has(getKey(symbol, interval))) {
                //     console.error("🚀 ~ f ~ assetStore: ", symbol)
                //     return
                // }

                const key = getKey(symbol, interval)

                // process.exit()

                // console.log(`${options.p}/${key}`)

                if (dataAvailable) {
                    const c = await ReadJsonFile(`${options.p}/${key}`) as InstrumentsState[][]
                    if (!c) return
                    console.log("🚀 ~ getting  ~ symbol:", symbol)

                    c[0].forEach(kline => {
                        updateHistory(key, kline.k, { limit: 3000, backTest: true, omitIndicators: options.omitIndicators })
                    })
                    return
                }


                console.log("🚀 ~ fetching ~ symbol:", symbol)


                const [newer, older, oldest] = await Promise.all([
                    restClient.getKlines({
                        symbol,
                        limit: 1000,
                        interval,
                        ...(options?.end && { endTime: options?.end }),
                    }),
                    restClient.getKlines({
                        symbol,
                        limit: 1000,
                        interval,
                        ...(options?.end && { endTime: options?.end - IntervalToMinutes(interval) * 60 * 1000 * 1000 }),
                    }),
                    restClient.getKlines({
                        symbol,
                        limit: 1000,
                        interval,
                        ...(options?.end && { endTime: options?.end - IntervalToMinutes(interval) * 60 * 1000 * 1000 * 2 }),
                    }),
                ])

                const responseOldest = oldest
                const responseOlder = older
                const responseNewer = newer


                if (responseNewer.length)//@ts-expect-error nothing matters
                    if (!responseOlder.length) responseOlder[0] = [(+responseNewer[0]?.[0] - IntervalToMinutes(interval) * 60 * 1000).toString()]
                if (responseOlder.length)//@ts-expect-error nothing matters
                    if (!responseOldest.length) responseOldest[0] = [(+responseOlder[0]?.[0] - IntervalToMinutes(interval) * 60 * 1000).toString()]

                if (

                    !(+responseOlder[responseOlder.length - 1]?.[0] + IntervalToMinutes(interval) * 60 * 1000 === +responseNewer[0]?.[0])
                    || !(+responseOldest[responseOldest.length - 1]?.[0] + IntervalToMinutes(interval) * 60 * 1000 === +responseOlder[0]?.[0])
                ) {
                    console.log(symbol, responseOldest.length, responseOlder.length, responseNewer.length)
                } else {

                    const candlesList = responseOldest.concat(responseOlder.concat(responseNewer))
                    console.log("🚀 ~ processSymbol", symbol, candlesList.length)



                    const klines = candlesList.map(k => ({
                        t: k[0] + IntervalToMinutes(interval) - 1,
                        o: +k[1],
                        h: +k[2],
                        l: +k[3],
                        c: +k[4],
                        v: +k[5],
                        // turnover: parseFloat(k[6]),
                    })).filter((e) => e.c)

                    klines.forEach(kline => {
                        updateHistory(key, kline, { limit: 3000, backTest: true, omitIndicators: options.omitIndicators })
                    })

                    await addObjectToFile(`${options.p}/${key}`, klines.map((e) => ({ k: e })))


                }



            } catch (error) {
                console.log("🚀 ~ binance ~ error: test", error)
            }
            return
        }


        // Process each slice sequentially, but limit concurrency *inside* each slice

        await Promise.allSettled(
            symbols.map(symbol => run(() => processSymbol(symbol)))
        );


    } catch (error) {
        console.error("🚀 ~ getVolumeFromClient ~ error:", error)
        await traderBoy().send(`error: at get kline history ${JSON.stringify(error?.message)}`)
    }
}
export async function GetBinanceKlineHistory(
    options?: {
        interval: KlineInterval
        limit?: number,
        symbols?: string[],
        UnConfirmed?: boolean,
        omitIndicators?: boolean,
        debug?: boolean,
        end?: number,
        tag?: string
        backTest?: {
            end: number,
            History: InstrumentsState[],
            mutateKline?: boolean
        }
    }) {



    const S = options?.symbols || monitoredBinanceSymbols
    // console.log("🚀 ~ GetBinanceKlineHistory ~ S:", S)
    //   await  addObjectToFile("binance_sym", S)
    // process.exit()
    const millisecondsInterval = IntervalToMinutes(options.interval) * 1000 * 60

    // for (let i = 0; i < S.length; i++) {
    //     const symbol = S[i];
    //     await processSymbol(symbol)
    // }
    async function processSymbol(symbol: string) {
        try {


            const limit = options?.limit
                ? options.limit + 2
                : options.interval === BOT_CONFIG.BINANCE_INTERVALS[0] ? BOT_CONFIG.LIMIT_HISTORY + 2 : BOT_CONFIG.MAX_INDICATOR_PERIOD + 2


            const response = await restClient.getKlines({
                symbol,
                limit,
                interval: options.interval,
            })
            if (response)
                console.log("🚀 ~ processSymbol ~ response:", response.length)

            if (
                response.length < limit - 2
                || response[response.length - 1][0] + (2 * millisecondsInterval) < Date.now()
            ) {
                monitoredBinanceSymbols = monitoredBinanceSymbols.filter(s => s !== symbol)
            } else {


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

            }



        } catch (error) {
            console.log("🚀 ~ binance ~ error: 2", error)

        }
        return
    }


    const run = createRateLimitedRunner(5, 10, 500);


    // Process each slice sequentially, but limit concurrency *inside* each slice

    await Promise.allSettled(
        S.map(symbol => run(() => processSymbol(symbol)))
    );
    // S.map(async symbol => await processSymbol(symbol))



}


export function subscribeToKlinesBinance(symbols: string[], interval: string): boolean {
    // if (!wsClient || !symbols.length) return false;

    const limit = BOT_CONFIG.MAX_MONITORED_SYMBOLS
    const topics = (symbols as string[]).slice(0, limit).map(symbol => `${symbol.toLowerCase()}@kline_${interval}`);

    try {
        console.log("🚀 ~ subscribeToKlinesBinance ~ topics:", topics)
        wsClient.subscribe(topics.slice(0, 200), "main");
        if (topics.length > 200)
            wsClient2.subscribe(topics.slice(200), "main");
        // for (let i = 0; i < symbols.length; i++) {
        //     const s = symbols[i];
        // }
        console.info(`Subscribed to ${topics.length} Kline streams`);
        return true;
    } catch (error) {
        console.error('Kline subscription error:', (error as Error).message);
        return false;
    }
}
export function unsubscribeFromKlinesBinance(symbols: string[], interval: string): boolean {
    if (!wsClient || !symbols.length) return false;


    try {
        const topics = (symbols as string[]).map(symbol => `${symbol.toLowerCase()}@kline_${interval}`);
        wsClient.unsubscribe(topics, "main");
        console.info(`unSubscribed from ${symbols.length} Kline streams`);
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
//         wsClient.unsubscribeV5(monitoredBinanceSymbols, 'spot');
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
    // if (PrivateWsClient) {
    //     PrivateWsClient.closeAll();
    // }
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