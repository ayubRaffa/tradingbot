import { traderBoy } from 'alerts/telegram';
import { BOT_CONFIG, MEXC_INTERVALS, MexcWsOptions } from 'config';
import * as Mexc from 'mexc-api-sdk';
import { MexcInstrument } from './types';
import { createRateLimitedRunner, getKey, IntervalToMinutes } from 'utils';
import { updateHistory } from 'candles_Process';


const client = new Mexc.Spot(...MexcWsOptions);

export let monitoredMexcSymbols: string[] = [];
export let highVolumeMexcSymbols: string[] = [];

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
        await handleMexcTickers(res);
      } finally {
        isProcessing = false;
      }
      onMexcClosedImCandle(res);
      // if (res.k.i !== BOT_CONFIG.Mexc_INTERVALS[0]) {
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

const subscribed = new Set<string>();

let ws: WebSocket
export function initializeMexcWebSocket() {
  ws = new WebSocket("wss://wbs-api.mexc.com/ws");

  ws.onopen = () => {
    console.log("Connected");
  };

  ws.onmessage = (event) => {
    const message = JSON.parse(event.data);

    if (message.channel === "push.kline") {
      console.log(message);
    }
  };

  ws.onerror = console.error;

  ws.onclose = () => {
    console.log("Disconnected");
  };
}

function channel(symbol: string, interval: string) {
  return `spot@public.kline.v3.api@${symbol}@${interval}`;
}

export function subscribeTOMexcKlines(
  symbols: string[],
  interval = "Min1"
) {
  const newSymbols = symbols.filter(
    (symbol) => !subscribed.has(`${symbol}:${interval}`)
  );

  if (!newSymbols.length) return;

  ws.send(
    JSON.stringify({
      method: "SUBSCRIPTION",
      params: newSymbols.map((symbol) =>
        channel(symbol, interval)
      ),
    })
  );

  for (const symbol of newSymbols) {
    subscribed.add(`${symbol}:${interval}`);
  }
}

function unsubscribeKlines(
  symbols: string[],
  interval = "Min1"
) {
  const existingSymbols = symbols.filter(
    (symbol) => subscribed.has(`${symbol}:${interval}`)
  );

  if (!existingSymbols.length) return;

  ws.send(
    JSON.stringify({
      method: "UNSUBSCRIPTION",
      params: existingSymbols.map((symbol) =>
        channel(symbol, interval)
      ),
    })
  );

  for (const symbol of existingSymbols) {
    subscribed.delete(`${symbol}:${interval}`);
  }
}


export async function filterMexcSymbols() {

  const minVolume = BOT_CONFIG.MINIMUM_VOLUME
  const limit = BOT_CONFIG.MAX_MONITORED_SYMBOLS
  try {
    console.info(`Fetching symbols with volume > $${minVolume.toLocaleString()}...`);


    const response = await client.ticker24hr();
    // if (response.retCode !== 0) {
    //     throw new Error(`API Error: ${response.retMsg}`);
    // }
    const blacklist = ["BTTCUSDT", "USD1USDT", "USDPUSDT", "USDCUSDT", "SHIBUSDT", "RLUSDUSDT", "USDDUSDT", "USDTBUSDT", "DAIUSDT", "USDCUSDT", "USDEUSDT", "BUSDT", "PYUSDT", "GUSDT", "FDUSDT", "TUSDT"]

    // Filter and process symbols based on criterias
    // console.log("🚀 ~ getSymbols ~ response:", response)
    const symbolData = response
      .filter((ticker) => ticker.symbol.endsWith("USDT") && !blacklist.includes(ticker.symbol))
      .sort(
        (a, b) =>
          Number(b.quoteVolume) - Number(a.quoteVolume)
      )

    highVolumeMexcSymbols = symbolData
      .filter((ticker) => Number(ticker.quoteVolume) > minVolume)
      .slice(0, limit)
      .map((ticker) => ticker.symbol);


    monitoredMexcSymbols = symbolData
      .slice(0, limit)
      .map((ticker) => ticker.symbol);

    console.log("🚀 ~ getSymbols ~ monitoredMexcSymbols:", monitoredMexcSymbols.length)
    // await addObjectToFile( "binance_sym", monitoredBinanceSymbols)

  } catch (error) {
    console.log("🚀 ~ getSymbols ~ error:", error)
    return [];
  }
}



export let monitoredMexcSymbols: string[] = [];
export let MexcInstruments: Record<string, MexcInstrument> = {};

export async function loadMexcCoinsInstruments() {
  try {
    const { symbols } = await client.exchangeInfo();

    monitoredMexcSymbols = symbols
      .filter(
        (s) =>
          s.status === "1" &&
          s.quoteAsset === "USDT" &&
          s.isSpotTradingAllowed === true
      )
      .map((s) => s.symbol);

    MexcInstruments = {};

    for (const s of symbols) {
      const priceFilter = s.filters?.find(
        (f) => f.filterType === "PRICE_FILTER"
      );

      MexcInstruments[s.symbol] = {
        quotePrecision: s.quotePrecision,

        // MEXC provides this directly
        stepSize: Number(s.baseSizePrecision),

        // Need the actual PRICE_FILTER structure
        tickSize: Number(priceFilter?.tickSize ?? 0),
      };
    }
  } catch (error) {
    console.log(
      "🚀 ~ loadMexcCoinsInstruments ~ error:",
      error
    );

    await traderBoy().send(
      `error at loadMexcCoinsInstruments ${error}`
    );

    process.exit(1);
  }
}


export async function GetMexcKlineHistory(
  options?: {
    interval: typeof MEXC_INTERVALS[number]
    limit?: number,
    symbols?: string[],
    UnConfirmed?: boolean,
    omitIndicators?: boolean,
    debug?: boolean,
    end?: number,
    tag?: string
    backTest?: {
      end: number,
      History: MexcInstrument[],
      mutateKline?: boolean
    }
  }) {



  const S = options?.symbols || monitoredMexcSymbols
  // console.log("🚀 ~ GetMexcKlineHistory ~ S:", S)
  //   await  addObjectToFile("Mexc_sym", S)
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
        : options.interval === BOT_CONFIG.Mexc_INTERVALS[0] ? BOT_CONFIG.LIMIT_HISTORY + 2 : BOT_CONFIG.MAX_INDICATOR_PERIOD + 2


      const response = await client.klines(
        symbol,
        options.interval,
        { limit },
      )
      if (response)
        console.log("🚀 ~ processSymbol ~ response:", response.length)

      if (
        response.length < limit - 2
        || response[response.length - 1][0] + (2 * millisecondsInterval) < Date.now()
      ) {
        monitoredMexcSymbols = monitoredMexcSymbols.filter(s => s !== symbol)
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





        klines.forEach(kline => {
          updateHistory(key, kline, { limit, omitIndicators: options?.omitIndicators })
        })

      }



    } catch (error) {
      console.log("🚀 ~ Mexc ~ error: 2", error)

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