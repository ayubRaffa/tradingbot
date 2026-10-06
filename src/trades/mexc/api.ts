import { traderBoy } from 'alerts/telegram';
import { BOT_CONFIG, intervals, MEXC_INTERVALS, MexcWsOptions } from 'config';
import * as Mexc from 'mexc-api-sdk';
import { MexcInstrument } from './types';
import { createKey, createRateLimitedRunner, IntervalToMinutes } from 'utils';
import { updateHistory } from 'candles_Process';
import { startKlineWs } from './mexc-api-demo/publicWs';
import { onMexcClosedImCandle } from 'Handlers';


export const MexcClient = new Mexc.Spot(...MexcWsOptions);


export let monitoredMexcSymbols: string[] = [];
// export let highVolumeMexcSymbols: string[] = [];




export async function initializeMexcWebSocket() {
  const marketWs = await startKlineWs({

    // Called exactly when the previous
    // candle is detected as finished.
    onCandleClosed: onMexcClosedImCandle,

  });
  return marketWs
}



export async function filterMexcSymbols() {

  const minVolume = BOT_CONFIG.MINIMUM_VOLUME
  const limit = BOT_CONFIG.MAX_MONITORED_SYMBOLS
  try {
    console.info(`Fetching symbols with volume > $${minVolume.toLocaleString()}...`);


    const response = await MexcClient.ticker24hr();
    // if (response.retCode !== 0) {
    //     throw new Error(`API Error: ${response.retMsg}`);
    // }

    const blacklist = ["BTTCUSDT", "USD1USDT", "USDPUSDT", "USDCUSDT", "SHIBUSDT", "RLUSDUSDT", "USDDUSDT", "USDTBUSDT", "DAIUSDT", "USDCUSDT", "USDEUSDT", "BUSDT", "PYUSDT", "GUSDT", "FDUSDT", "TUSDT"]

    // Filter and process symbols based on criterias
    // console.log("🚀 ~ getSymbols ~ response:", response)
    const symbolData = response
      .filter((ticker) => ticker.symbol.endsWith("USDT")
        && !blacklist.includes(ticker.symbol)
        && +ticker.quoteVolume >= minVolume
        && monitoredMexcSymbols.includes(ticker.symbol)
      )
      .sort(
        (a, b) =>
          Number(b.quoteVolume) - Number(a.quoteVolume)
      )



    // highVolumeMexcSymbols = symbolData
    //   .filter((ticker) => Number(ticker.quoteVolume) > minVolume)
    //   .slice(0, limit)
    //   .map((ticker) => ticker.symbol);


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



export let MexcInstruments: Record<string, MexcInstrument> = {};

// export async function loadMexcCoinsInstruments() {
//   try {
//     const response = await MexcClient.exchangeInfo();

//     const symbols = response.symbols ?? [];
//     monitoredMexcSymbols = symbols
//       .filter((s) =>
//         s.status === "1" &&
//         s.quoteAsset === "USDT" &&
//         s.isSpotTradingAllowed === true
//       )
//       .map((s) => s.symbol);


//     MexcInstruments = {};

//     for (const s of symbols) {

//       const priceFilter = s.filters?.find(
//         (f) => f.filterType === "PRICE_FILTER"
//       );

//       /*
//        * MEXC baseSizePrecision is the quantity precision.
//        *
//        * Example:
//        *   baseSizePrecision = "0.000001"
//        *
//        * means quantity must be a multiple of:
//        *
//        *   0.000001
//        */
//       const stepSize = Number(s.baseSizePrecision);

//       /*
//        * PRICE_FILTER.tickSize gives the minimum price increment.
//        */
//       const tickSize = Number(
//         priceFilter?.tickSize ?? 0
//       );

//       /*
//        * Do not add an instrument if MEXC did not give
//        * valid precision information.
//        */
//       if (
//         !Number.isFinite(stepSize) ||
//         stepSize <= 0 ||
//         !Number.isFinite(tickSize) ||
//         tickSize <= 0
//       ) {
//         continue;
//       }

//       MexcInstruments[s.symbol] = {
//         quotePrecision: Number(s.quotePrecision),
//         stepSize,
//         tickSize,
//       };
//     }


//   } catch (error: unknown) {
//     console.log(
//       "🚀 ~ loadMexcCoinsInstruments ~ error:",
//       error
//     );

//     await traderBoy().send(
//       `error at loadMexcCoinsInstruments ${error instanceof Error
//         ? error.message
//         : String(error)
//       }`
//     );

//     process.exit(1);
//   }
// }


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


      // const response = await MexcClient.klines(
      //   symbol,
      //   options.interval,
      //   { limit },
      // )
      const response = await fetch(
        `https://api.mexc.com/api/v3/klines?symbol=${symbol}&interval=${options.interval}&limit=${limit}`
      );

      const data = await response.json();


      if (
        data.length < limit - 2
        || data[data.length - 1][0] + (2 * millisecondsInterval) < Date.now()
      ) {
        monitoredMexcSymbols = monitoredMexcSymbols.filter(s => {
          return s !== symbol;
        })
      } else {


        if (!options?.UnConfirmed) data?.pop()

        const key = createKey(symbol, "mx", options.interval, options?.tag)

        if (options?.debug)
          console.log("🚀 ~ f ~ data:", data?.length, key)


        const klines = data.map(k => ({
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


export async function loadMexcCoinsInstruments() {
  try {
    const response = await MexcClient.exchangeInfo();
    let symbols = response.symbols ?? [];

    // Only monitor active USDT spot symbols.
    symbols = symbols
      .filter(
        (s) =>
          s.status === "1" &&
          s.quoteAsset === "USDT" &&
          s.isSpotTradingAllowed === true,
      )


    MexcInstruments = {};
    for (const s of symbols) {
      if (
        s.status !== "1" ||
        s.quoteAsset !== "USDT" ||
        s.isSpotTradingAllowed !== true
      ) {
        continue;
      }

      // ------------------------------------------------------------
      // QUANTITY
      //
      // MEXC baseSizePrecision is the minimum quantity increment.
      //
      // Example:
      //   baseSizePrecision: "0.000001"
      //   => quantity step = 0.000001
      // ------------------------------------------------------------
      const stepSize = Number(s.baseSizePrecision);

      if (!Number.isFinite(stepSize) || stepSize <= 0) {
        continue;
      }

      // ------------------------------------------------------------
      // PRICE
      //
      // Prefer explicit PRICE_FILTER.tickSize if available.
      //
      // Some MEXC exchangeInfo responses don't contain PRICE_FILTER,
      // like the BTCUSDT response you provided.
      //
      // In that case:
      //
      //   quotePrecision = 2
      //   => price increment = 0.01
      // ------------------------------------------------------------
      const priceFilter = s.filters?.find(
        (f) => f.filterType === "PRICE_FILTER",
      );

      let tickSize = Number(priceFilter?.tickSize ?? 0);

      if (!Number.isFinite(tickSize) || tickSize <= 0) {
        const quotePrecision = Number(s.quotePrecision);

        if (
          Number.isFinite(quotePrecision) &&
          quotePrecision >= 0
        ) {
          tickSize = 10 ** -quotePrecision;
        }
      }

      if (!Number.isFinite(tickSize) || tickSize <= 0) {
        continue;
      }

      // ------------------------------------------------------------
      // PRECISION
      // ------------------------------------------------------------
      const quotePrecision = Number(s.quotePrecision);

      if (
        !Number.isFinite(quotePrecision) ||
        quotePrecision < 0
      ) {
        continue;
      }

      // ------------------------------------------------------------
      // STORE
      // ------------------------------------------------------------
      MexcInstruments[s.symbol] = {
        quotePrecision,
        stepSize,
        tickSize,
      };
      monitoredMexcSymbols.push(s.symbol)
    }

    console.log(
      `Loaded ${Object.keys(MexcInstruments).length} MEXC USDT instruments`,
    );

  } catch (error: unknown) {
    console.log(
      "🚀 ~ loadMexcCoinsInstruments ~ error:",
      error,
    );

    await traderBoy().send(
      `error at loadMexcCoinsInstruments ${error instanceof Error
        ? error.message
        : String(error)
      }`,
    );

    process.exit(1);
  }
}
