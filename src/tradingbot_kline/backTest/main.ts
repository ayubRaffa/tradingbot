import { GetKlineHistoryForTest, getSymbols, monitoredSymbols } from "tradingbot_kline/api";
import { coinsMap } from "tradingbot_kline/candles_Process";
import { BOT_CONFIG } from "tradingbot_kline/config";
import { movingAverage_Kama2Strategy, movingAverageX_KAMAStrategy } from "tradingbot_kline/strategies/ma";
import { Strategies } from "tradingbot_kline/trades/types";
import { CoinMapData, intervals } from "tradingbot_kline/types";
import { addObjectToFile, getKey, getSymbol, ReadJsonFile } from "tradingbot_kline/utils";

const { KLINE_INTERVAL, INDICATORS_AVAILABLE_AT, INDICATORS_MAX_LOOkUP } = BOT_CONFIG
export const Candidates: { str: Strategies["name"], symbol: string }[] = []
const baseDate = 1764100914215 // 'Tue Nov 25 2025 21:02:15 GMT+0100 (GMT+01:00)'
const historyLength = 2000
const nextBackTestPeriod = (interval: intervals, next: number = 0) => baseDate - historyLength * +interval * 60 * 1000 * next


type r = Record<Strategies["name"], { BE?: number, SL?: number, none?: number }>

const ResultsState = new Map<intervals, r>()

let entries: [string, CoinMapData[]][] = null

const lengthForTest = historyLength - INDICATORS_AVAILABLE_AT - INDICATORS_MAX_LOOkUP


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
        await GetKlineHistoryForTest(KLINE_INTERVAL, {
            end: nextBackTestPeriod(KLINE_INTERVAL, page),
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

async function startBackTesting(nextMin: number, slice: string) {
    /* const entries = Array.from(coinsMap.entries()) .filter(([k, c]) => {
             // const m = Market(c.map(e => e.heiken)).isNoisy
             if (ZeroTradesAvg(c.map(e => e.kline), 20) >= 0.8)
                 return false

             const priceChangePct = c[c.length - 1].indicators.atr / c[c.length - 1].kline.c * 100

             return priceChangePct > 0.1 && priceChangePct < 0.8
         }) */



    // console.info(`entries.length: ${entries.length} `);

    if (lengthForTest === nextMin + 10) {
        const resultsObject = Array.from(ResultsState.entries())
        if (resultsObject.length) {
            const lastRes = resultsObject[resultsObject.length - 1][1].movingAverageX_KAMA
            console.log("results", lastRes)
            console.log(lastRes.BE / lastRes.SL * 100)
        }
        return
    }
    const subjectIndexStart = -lengthForTest + nextMin
    // console.log("🚀 ~ startBackTesting ~ subjectIndexStart:", subjectIndexStart)

    for await (const [key, c] of entries) {
        const subject = c.slice(0, subjectIndexStart)
        const symbol = getSymbol(key)

        if (!subject.length) {
            console.count("lengths")
            console.log(c.length)
            continue
        }
        const s =
            await movingAverage_Kama2Strategy(symbol, subject)
        // || await oversoldStrategy(symbol, subject)
        // || await oversold_ErStrategy(symbol, subject)
        // || await BreakOutStrategy(symbol, subject)
        // || await stareCaseXStrategy(symbol, subject)
        // || await oversold_Er1Strategy(symbol, subject)
        // || await oversold_Er2Strategy(symbol, subject)


        if (s) Candidates.push({ str: s, symbol });

        (["1", "3", "5", "15", "30", "60", "240"] as intervals[]).filter(e => e !== KLINE_INTERVAL).forEach(i => {
            coinsMap.delete(getKey(symbol, i))
        })


    }

    if (Candidates.length) {
        Candidates.map(c => {
            computeResults(c, subjectIndexStart)
        })
    }
    Candidates.length = 0
    await startBackTesting(nextMin + 1, slice)

    // const CandlesHistory = coinsMap.get(getKey(symbol))
};





const computeResults = (candidate: typeof Candidates[0], subjectIndexStart: number) => {
    // console.log("🚀 ~ t ~ symbol:", candidate)
    const key = KLINE_INTERVAL
    if (!ResultsState.has(key)) ResultsState.set(key, {
        oversold: undefined,
        breakOut: undefined,
        movingAverageX_KAMA: undefined,
    })

    const results = ResultsState.get(key)

    results[candidate.str] ||= { BE: 0, SL: 0, none: 0 }

    const history = entries.find(e => e[0] === getKey(candidate.symbol))[1]

    const { c: entry } = history[history.length + subjectIndexStart].kline
    const xPercent = (history[history.length + subjectIndexStart].indicators.atr * 10)
    const diff = 2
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


    ; (async function () {
        // addObjectToFile("symbols", monitoredSymbols)

        // await fetchHistory(0)
        // await addObjectToFile(`data_${0}_${KLINE_INTERVAL}`, Array.from(coinsMap.entries()))
        const pages = 10

        for (let p = 0; p < pages; p++) {


            console.log("p", p)
            let data = (await ReadJsonFile(`data_${baseDate}_${p}_${KLINE_INTERVAL}`))
            if (!data) {
                await fetchHistory(p)
                await addObjectToFile(`data_${baseDate}_${p}_${KLINE_INTERVAL}`, Array.from(coinsMap.entries()))
                data = (await ReadJsonFile(`data_${baseDate}_${p}_${KLINE_INTERVAL}`))
            }
            entries = data[0] as [string, CoinMapData[]][]

            await startBackTesting(0, p.toString())
        }
        const resultsObject = Array.from(ResultsState.entries())
        if (!resultsObject.length) {
            console.warn("no matches")
            process.exit()
        }
        await addObjectToFile(`results_${KLINE_INTERVAL}`, Array.from(ResultsState.entries()))
        process.exit()

    })()




