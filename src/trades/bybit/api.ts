/**
 * API client for Bybit Kline data
 */

import { WebsocketClient, RestClientV5 } from 'bybit-api';
import { InstrumentsState, Intervals, TickerData, exchanges } from '../../types';
import { addObjectToFile, createKey, createRateLimitedRunner, getKeySections, IntervalToMinutes, ReadJsonFile } from '../../utils';
import { traderBoy } from '../../alerts/telegram';
import { handleBybitTickers } from './trading';
import { BOT_CONFIG } from 'config';
import { assetStore, updateHistory } from 'candles_Process';
import { onBybitClosedImCandle } from 'Handlers';
import { PrivateWsClient } from './risk-manager';

export let BybitInstruments: Record<string, { quotePrecision: number, tickSize: number, basePrecision: number, maxOrderQty: number, minOrderQty: number, minOrderAmt: number, maxOrderAmt: number }>

export let monitoredBybitSymbols: string[] = [];
// export let highVolumeBybitSymbols: string[] = [];
// export function updateMonitoredSymbol(newList: string[]) { monitoredSymbols = newList }


let wsClient: WebsocketClient = null

export const restClient = new RestClientV5({ testnet: false });

/**
 * WebSocket event handlers
 */
let isProcessing = false;

export const wsEventHandlers = {
    update: async (res) => {
        if (!res.topic) { console.error('no topic'); return };
        if (res.topic.startsWith("kline")) {
            if (isProcessing) return;
            try {
                isProcessing = true;
                await handleBybitTickers(res);
            } finally {
                isProcessing = false;
            }

            if ((res.topic as string).includes(`.${BOT_CONFIG.INTERVALS.BY[0]}.`))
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

export async function getSymbols(key?: "symbols" | "bns", backTesting?: boolean, minimal?: boolean): Promise<TickerData[]> {
    if (backTesting) {
        const symbols = await ReadJsonFile(key) as string[]
        monitoredBybitSymbols = minimal ? symbols.slice(0, 50) : symbols
        console.log("🚀 ~ getSymbols ~ monitoredBybitSymbols:", monitoredBybitSymbols)
        return
    }
    const minVolume = BOT_CONFIG.MINIMUM_VOLUME.BY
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

        // highVolumeBybitSymbols = symbolData
        //     .filter(ticker => {
        //         return ticker.turnover24h >= minVolume
        //             && ticker.lastPrice
        //             && !stableCoins.includes(ticker.symbol);
        //     })
        //     .map(e => e.symbol)


        monitoredBybitSymbols = symbolData
            .filter(ticker => {
                return ticker.turnover24h >= minVolume
                    && ticker.lastPrice
                    && !stableCoins.includes(ticker.symbol);
                // return ticker.lastPrice
                //     && !stableCoins.includes(ticker.symbol);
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
        await traderBoy(`error at loadCoinsInstruments ${error}`)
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

        const run = createRateLimitedRunner(3, 10, 750);

        async function processSymbol(symbol: string) {

            try {
                const millisecondsInterval = IntervalToMinutes(options.interval) * 1000 * 60
                // console.log("🚀 ~ processSymbol ~ millisecondsInterval:", millisecondsInterval)



                const limit = options?.limit
                    ? options.limit + 2
                    : options.interval === BOT_CONFIG.INTERVALS.BY[0] ? BOT_CONFIG.LIMIT_HISTORY + 2 : BOT_CONFIG.MAX_INDICATOR_PERIOD + 2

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

                const key = createKey(symbol, "by", options.interval, options?.tag)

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




                // if (options?.backTest?.mutateKline) {

                //     const lastHFHistory = klines[klines.length - 1]
                //     const LFHistory = options.backTest.History
                //     const numberOfCandles = (+options.backTest.end - +lastHFHistory.t) / (+BOT_CONFIG.BACK_TEST_INTERVAL * 1000 * 60)
                //     // console.log("🚀 ~ processSymbol ~ options.backTest.History:", options.backTest.History)

                //     klines[klines.length - 1].l = Math.min(...LFHistory.slice(-numberOfCandles).map(c => c.k.l))
                //     klines[klines.length - 1].h = Math.max(...LFHistory.slice(-numberOfCandles).map(c => c.k.h))
                //     klines[klines.length - 1].c = LFHistory[LFHistory.length - 1].k.c


                // }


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
        await traderBoy(`error: at get kline history ${JSON.stringify(error?.message)}`)
    }
}





/**
 * Subscribes to Kline updates for symbols
 */
export function subscribeToKlines(symbols: string[], interval: string): boolean {
    if (!wsClient || !symbols.length) return false;

    const limit = BOT_CONFIG.MAX_MONITORED_SYMBOLS

    const topics = symbols.slice(0, limit).map(symbol => `kline.${interval}.${symbol}`);

    try {
        wsClient.subscribeV5(topics, 'spot');
        console.info(`Subscribed to ${topics.length} Kline streams`);
        return true;
    } catch (error) {
        console.error('Kline subscription error:', (error as Error).message);
        return false;
    }
}
export function unsubscribeFromKlines(symbols: string[] | "all", interval: string): boolean {
    if (!wsClient) return false;
    // if (symbols === "all") {
    //     wsClient.unsubscribeV5(monitoredSymbols, 'spot');
    //     return true
    // }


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



    
