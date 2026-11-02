import { traderBoy } from "alerts/telegram";
import { updateHistory } from "candles_Process";
import { restClient as bnClient } from "trades/binance/api";
import { restClient as byClient, restClient } from "trades/bybit/api";
import { InstrumentsState, IntervalsBinance, Intervals } from "types";
import { addObjectToFile, createRateLimitedRunner, IntervalToMinutes, ReadJsonFile, replaceobjectToFile } from "utils";
import { monitoredSymbols } from "./main";
function getKey(symbol: string, interval: string) { return `${interval}.${symbol}` }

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
          bnClient.getKlines({
            symbol,
            limit: 1000,
            interval,
            ...(options?.end && { endTime: options?.end }),
          }),
          bnClient.getKlines({
            symbol,
            limit: 1000,
            interval,
            ...(options?.end && { endTime: options?.end - IntervalToMinutes(interval) * 60 * 1000 * 1000 }),
          }),
          bnClient.getKlines({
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
  }
}
export async function GetKlineHistoryForTest(interval: Intervals, symbols: string[],
  options?: {
    omitIndicators?: boolean
    start?: number,
    end?: number
    p?: number
  }) {



  try {
    // const slices = sliceIntoChunks(S, 5).filter(e => e && e.length)

    // const slices = sliceIntoChunks(S, 5).filter(e => e && e.length)
    // let dataAvailable = false
    const run = createRateLimitedRunner(5, 10, 500);
    // if (await ReadJsonFile(`${options.p}/${interval}.BTCUSDT`))
    // dataAvailable = true

    // await f(S)
    async function processSymbol(symbol: string) {
      const key = getKey(symbol, interval)

      try {





        // process.exit()

        console.log(`${options.p}/${key}`)

        // if (dataAvailable) {
        const c = await ReadJsonFile(`${options.p}/${key}`) as InstrumentsState[][]
        if (c?.length) {

          console.log("🚀 ~ getting  ~ symbol:", symbol)

          c[0].forEach(kline => {
            updateHistory(key, kline.k, { limit: 3000, backTest: true, omitIndicators: options.omitIndicators })
          })
          return
        }
        // }


        console.log("🚀 ~ fetching ~ symbol:", symbol)


        const [newer, older, oldest] = await Promise.all([
          byClient.getKline({

            symbol,
            category: "spot",
            limit: 1000,
            interval,
            ...(options?.end && { end: options?.end }),
          }),
          byClient.getKline({
            symbol,
            category: "spot",
            limit: 1000,
            interval,
            ...(options?.end && { end: options?.end - +interval * 60 * 1000 * 1000 }),
          }),
          byClient.getKline({
            symbol,
            category: "spot",
            limit: 1000,
            interval,
            ...(options?.end && { end: options?.end - +interval * 60 * 1000 * 1000 * 2 }),
          }),
        ])

        const responseNewer = newer.result.list.reverse()
        const responseOlder = older.result.list.reverse()
        const responseOldest = oldest.result.list.reverse()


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

          await addObjectToFile(`${options.p}/${key}`,
            klines.map((e) => ({ k: e })))

        }



      } catch (error) {
        console.log("🚀 ~ bybit ~ error: test", error?.message)
        console.log("🚀 ~ bybit ~ error: test", key)
        // if (error?.message.includes("undefined")) {

        //   const c = monitoredSymbols.filter((e) => e != symbol)
        //   monitoredSymbols.length = 0
        //   monitoredSymbols.push(...c)
        //   await replaceobjectToFile("symbols", monitoredSymbols)

        // }

      }
      return
    }


    // Process each slice sequentially, but limit concurrency *inside* each slice

    await Promise.allSettled(
      symbols.map(symbol => run(() => processSymbol(symbol)))
    );


  } catch (error) {
    console.error("🚀 ~ getVolumeFromClient ~ error:", error?.message)
    await traderBoy(`error: at get kline history ${JSON.stringify(error?.message)}`)
  }
}


// Initialize the Bybit V5 Rest Client (No API keys needed for public market data)

async function calculateCVD(symbol = 'BTCUSDT') {
  try {
    console.log(`Fetching recent trades for ${symbol}...`);

    // Fetch public trade history (Bybit returns up to recent 1000 trades)
    const response = await restClient.getPublicTradingHistory({
      category: "spot",
      symbol: symbol,
      limit: 1000, // Max limit per request
    });

    if (response.retCode !== 0) {
      throw new Error(`Bybit API Error: ${response.retMsg}`);
    }

    // Bybit returns trades in chronological or reverse-chronological order depending on updates;

    const trades = response.result.list.reverse();

    let cumulativeVolumeDelta = 0;

    trades.forEach((trade) => {
      const size = parseFloat(trade.size);
      // In Bybit API:
      // isBuyerMaker === true means seller matched a buy market order -> Taker was Buyer (Buy Volume)
      // isBuyerMaker === false means buyer matched a sell market order -> Taker was Seller (Sell Volume)
      const isBuy = trade.side === "Buy";

      if (isBuy) {
        cumulativeVolumeDelta += size;
      } else {
        cumulativeVolumeDelta -= size;
      }


    });

    console.log(`\nSuccessfully calculated CVD for ${trades.length} trades.`);
    console.log(`Final CVD Value: ${cumulativeVolumeDelta.toFixed(4)} contracts\n`);
    return cumulativeVolumeDelta


  } catch (error) {
    console.error('Error fetching or calculating CVD:', error);
  }
}
