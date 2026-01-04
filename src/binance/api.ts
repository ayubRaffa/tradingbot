/**
 * API client for binance Kline data
 */

import { getKey, IntervalMinutes, ReadJsonFile } from '../utils';
import { traderBoy } from '../alerts/telegram';
import { onBinanceClosed1mCandle } from 'Handlers';
import { WebsocketClient, MainClient, KlineInterval } from 'binance';
import { BOT_CONFIG } from 'config';
import { updateHistory } from 'candles_Process';
import { handleBinanceTickers } from './trades/trading';
export let instruments: Record<string, {
    tickSize: number;
    stepSize: number;
}>

export let monitoredSymbols: string[] = [];
// export function updateMonitoredSymbol(newList: string[]) { monitoredSymbols = newList }

let wsClient: WebsocketClient = null
let wsClient2: WebsocketClient = null

export const restClient = new MainClient();

/**
 * WebSocket event handlers
 */
// let processTicker = true
export const wsEventHandlers = {
    update: async (res) => {
        console.log("🚀 ~ res update:", res)
    },
    message: async (res) => {
        if (res.e === "kline") {
            // if (processTicker) {
            //     processTicker = false
            await handleBinanceTickers(res)
            // processTicker = true
            // }
            if (res.k.i === "1m")
                onBinanceClosed1mCandle(res);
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
export async function filterBinanceSymbols(backTesting?: boolean, minimal?: boolean) {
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


        const response = await restClient.get24hrChangeStatistics({ symbols: monitoredSymbols });

        // if (response.retCode !== 0) {
        //     throw new Error(`API Error: ${response.retMsg}`);
        // }
        const stableCoins = ["RLUSDUSDT", "USDDUSDT", "USDTBUSDT", "DAIUSDT", "USDCUSDT", "USDEUSDT", "BUSDT", "PYUSDT", "GUSDT", "FDUSDT", "TUSDT"]

        // Filter and process symbols based on criterias
        // console.log("🚀 ~ getSymbols ~ response:", response)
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


export async function loadBinanceCoinsInstruments() {
    try {
        const { symbols } = await restClient.getExchangeInfo()
        monitoredSymbols = symbols
            .filter((s) => s.status === "TRADING" && s.quoteAsset === "USDT")
            .map((s) => s.symbol);
        console.log("🚀 ~ loadCoinsInstruments ~ monitoredSymbols:", monitoredSymbols)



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


export async function GetBinanceKlineHistory(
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



    const S = options?.symbols || monitoredSymbols
    const millisecondsInterval = IntervalMinutes(options.interval) * 1000 * 60

    for (let i = 0; i < S.length; i++) {
        const symbol = S[i];
        await processSymbol(symbol)
    }
    async function processSymbol(symbol: string) {
        try {
            // console.log("🚀 ~ processSymbol ~ BInterval(options.interval, false):", BInterval(options.interval, false))
            const limit = options?.limit ? options.limit + 2 : BOT_CONFIG.LIMIT_HISTORY + 2

            const response = await restClient.getKlines({
                symbol,
                limit,
                interval: options.interval,
            })

            // console.log(response[response.length - 1][0] + intervalNumber < Date.now())
            // console.log(new Date(response[response.length - 1][0]))

            if (
                response.length < limit - 2
                || response[response.length - 1][0] + (2 * millisecondsInterval) < Date.now()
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

}


export function subscribeToKlinesBinance(symbols: string[], interval: string): boolean {
    if (!wsClient || !symbols.length) return false;

    try {
        const topics = (symbols as string[]).map(symbol => `${symbol.toLowerCase()}@kline_${interval}`);
        console.log("🚀 ~ subscribeToKlinesBinance ~ topics:", topics)
        wsClient.subscribe(topics.slice(0, 200), "main");
        if (topics.length > 200)
            wsClient2.subscribe(topics.slice(200), "main");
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