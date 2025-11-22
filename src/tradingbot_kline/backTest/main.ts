import { GetKlineHistory, getSymbols, monitoredSymbols } from "tradingbot_kline/api";
import { coinsMap } from "tradingbot_kline/candles_Process";
import { BOT_CONFIG } from "tradingbot_kline/config";
import { oversold_Er1Strategy, oversold_Er2Strategy, oversold_ErStrategy, oversoldStrategy } from "tradingbot_kline/strategies/boll";
import { BreakOutStrategy } from "tradingbot_kline/strategies/breakOut";
import { CustomStrategy } from "tradingbot_kline/strategies/custom";
import { movingAverageX3Strategy, movingAverageX_KAMAStrategy } from "tradingbot_kline/strategies/ma3";
import { Strategies } from "tradingbot_kline/trades/types";
import { CoinMapData, intervals } from "tradingbot_kline/types";
import { addObjectToFile, getKey, getSymbol, ReadJsonFile, WriteTextFile } from "tradingbot_kline/utils";

export const Candidates: { str: Strategies["name"], symbol: string }[] = []
const baseDate = 1763323397148

const end = (interval: intervals, next: number = 0) => baseDate - 1000 * +interval * 60 * 1000 * next

// console.log(new Date(prev1000("1")),
//     new Date(prev1000("1", 1)),
//     new Date(prev1000("1", 2)))
// process.exit()
type r = Record<Strategies["name"], { BE?: number, SL?: number, none?: number }>

const ResultsState = new Map<intervals, r>()

console.log('🚀 Starting back Monitor...\n');

async function fetchHistory(page: number = 0): Promise<boolean> {
    try {

        // Get initial symbols
        await getSymbols(true);


        if (!monitoredSymbols.length) {
            throw new Error('No symbols to monitor');
        }


        // Minus one day

        // fetch history candles
        await GetKlineHistory(BOT_CONFIG.KLINE_INTERVAL, {
            debug: true,
            backTest: {
                end: end(BOT_CONFIG.KLINE_INTERVAL, page),
            },
            limit: 1000

        })


        console.log(`
  ${monitoredSymbols.length}
  `)


        if (monitoredSymbols.length === 0) {
            throw new Error('No symbols met the criteria');
        }


        return true


    } catch (error) {
        console.error("🚀 ~ startBackTesting ~ error:", error)

    }
}
let entries: [string, CoinMapData[]][] = null

async function startBackTesting(nextMin: number, slice: string) {
    /* const entries = Array.from(coinsMap.entries()) .filter(([k, c]) => {
             // const m = Market(c.map(e => e.heiken)).isNoisy
             if (ZeroTradesAvg(c.map(e => e.kline), 20) >= 0.8)
                 return false
 
             const priceChangePct = c[c.length - 1].indicators.atr / c[c.length - 1].kline.c * 100
 
             return priceChangePct > 0.1 && priceChangePct < 0.8
         }) */



    // console.info(`entries.length: ${entries.length} `);
    const lengthForTest = 1000 - BOT_CONFIG.LIMIT_HISTORY

    if (lengthForTest === nextMin + 10) {
        console.log("results", Array.from(ResultsState.entries()).reverse()[0][1])
        await addObjectToFile(`results_${slice}_${BOT_CONFIG.KLINE_INTERVAL}`, Array.from(ResultsState.entries()))
        process.exit()
    }
    const subjectIndexStart = -lengthForTest + nextMin
    console.log("🚀 ~ startBackTesting ~ subjectIndexStart:", subjectIndexStart)

    for await (const [key, c] of entries) {
        const subject = c.slice(0, subjectIndexStart)
        const symbol = getSymbol(key)


        const s =
            await movingAverageX_KAMAStrategy(symbol, subject)
            || await oversoldStrategy(symbol, subject)
            // || await movingAverageX3Strategy(symbol, subject)
            // || await oversold_ErStrategy(symbol, subject)
            || await BreakOutStrategy(symbol, subject)
        // || await CustomStrategy(symbol, subject)
        // || await oversold_Er1Strategy(symbol, subject)
        // || await oversold_Er2Strategy(symbol, subject)


        if (s) Candidates.push({ str: s, symbol });

        (["1", "3", "5", "15", "30", "60", "240"] as intervals[]).filter(e => e !== BOT_CONFIG.KLINE_INTERVAL).forEach(i => {
            coinsMap.delete(getKey(symbol, i))
        })


    }

    if (Candidates.length) {
        decideInstrument(Candidates, subjectIndexStart)
    }
    Candidates.length = 0
    startBackTesting(nextMin + 1, slice)

    // const CandlesHistory = coinsMap.get(getKey(symbol))
};

function decideInstrument(candidates: typeof Candidates, subjectIndexStart: number) {


    //*filter noisy regimes
    candidates.map(c => {
        // const history = entries.find(e => e[0] === getKey(c.symbol))[1]
        // const { indicators, kline } = history[history.length - 1]
        // // const isNoisy = isNoisyMarket(history.map(e => e.heiken), c.symbol)
        // return { atrPercent: indicators.atr / kline.c, candidate: c, turnOver: kline.v * kline.c }

        computeResults(c, subjectIndexStart)

    })
    // .filter(e => !e.isNoisy)

    // const { candidate } = instruments.sort((a, b) => b.turnOver - a.turnOver)[0]



    // computeResults(candidate, subjectIndexStart)

}



const computeResults = (candidate: typeof Candidates[0], subjectIndexStart: number) => {
    console.log("🚀 ~ t ~ symbol:", candidate)
    const key = BOT_CONFIG.KLINE_INTERVAL
    if (!ResultsState.has(key)) ResultsState.set(key, {
        oversold: undefined,
        oversold_Er: undefined,
        breakOut: undefined,
        movingAverageX2: undefined,
        movingAverageX: undefined,
        movingAverageX_KAMA: undefined,
        custom: undefined
    })

    const results = ResultsState.get(key)

    results[candidate.str] ||= { BE: 0, SL: 0, none: 0 }

    const history = entries.find(e => e[0] === getKey(candidate.symbol))[1]

    const { c: entry, t: timestamp } = history[history.length + subjectIndexStart].kline
    const xPercent = (history[history.length + subjectIndexStart].indicators.atr * 10)
    const diff = 1
    const exitCandle = history.slice(subjectIndexStart + 1).find(e =>
        e.kline.l <= entry - (xPercent / diff)
        || e.kline.h >= entry + xPercent
    )

    if (!exitCandle) {
        results[candidate.str].none++
        return
    }

    // const exitPeriod = exitCandle.kline.t - timestamp

    // results[candidate.str].periods.push(+(exitPeriod / 1000).toFixed(0))

    if (exitCandle.kline.l <= entry - (xPercent / diff)) {
        results[candidate.str].SL++
    } else
        results[candidate.str].BE++

}


(async function () {
    // addObjectToFile("symbols", monitoredSymbols)

    // await fetchHistory(0)
    // await addObjectToFile(`data_${0}_${BOT_CONFIG.KLINE_INTERVAL}`, Array.from(coinsMap.entries()))
    let data = (await ReadJsonFile(`data_${"0"}_${BOT_CONFIG.KLINE_INTERVAL}`))
    if (!data) {
        await fetchHistory(0)
        await addObjectToFile(`data_${0}_${BOT_CONFIG.KLINE_INTERVAL}`, Array.from(coinsMap.entries()))
        data = (await ReadJsonFile(`data_${"0"}_${BOT_CONFIG.KLINE_INTERVAL}`))
    }
    entries = data[0] as [string, CoinMapData[]][]

    await startBackTesting(0, "0")

})()




