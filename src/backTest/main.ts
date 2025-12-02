import { GetKlineHistory, GetKlineHistoryForTest, getSymbols, monitoredSymbols } from "api";
import { coinsMap } from "candles_Process";
import { BOT_CONFIG, intervals } from "config";
import { ErStrategy, movingAverage_Kama2Strategy } from "strategies/ma";
import { Strategies } from "trades/types";
import { InstrumentsState, Intervals } from "types";
import { addObjectToFile, getKey, getSymbol, ReadJsonFile } from "utils";

const { KLINE_INTERVAL, INDICATORS_AVAILABLE_AT, INDICATORS_MAX_LOOkUP } = BOT_CONFIG
export const Candidates: { str: Strategies["name"], symbol: string }[] = []
const baseDate = 1764614017397
const historyLength = 3000
const nextBackTestPeriod = (interval: Intervals, next: number = 0) => baseDate - historyLength * +interval * 60 * 1000 * next


type r = Record<Strategies["name"], { BE?: number, SL?: number, none?: number, Above?: number, AboveNn: number, TS: number, params: object }>

const ResultsState = new Map<string, r>()

let entries: [string, InstrumentsState[]][] = null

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
            resultsObject.map(e => {
                console.log("results", e[1])
                // console.log(e[1].movingAverageX_KAMA.BE / e[1].movingAverageX_KAMA.SL * 100)

            })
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
            console.log("key")
            continue
        }
        // if (!subject[subject.length - INDICATORS_MAX_LOOkUP].indicators) {
        //     console.log(symbol)
        //     console.log("no indicators")
        //     continue
        // }
        // const s = await ErStrategy(symbol, subject)
        const s = await movingAverage_Kama2Strategy(symbol, subject)


        if (s) Candidates.push({ str: s, symbol });

        (["1", "3", "5", "15", "30", "60", "720", "D", "240"] as Intervals[]).filter(e => e !== KLINE_INTERVAL).forEach(i => {
            coinsMap.delete(getKey(symbol, i))
        })


    }

    if (Candidates.length) {
        Candidates.map(c => {
            computeResults(c, subjectIndexStart, {
                diff: 1,
                xPercent: 10
            })
            computeResults(c, subjectIndexStart, {
                diff: 0.5,
                xPercent: 5
            })
        })
    }
    Candidates.length = 0
    await startBackTesting(nextMin + 1, slice)

    // const CandlesHistory = coinsMap.get(getKey(symbol))
};





const computeResults = async (candidate: typeof Candidates[0], subjectIndexStart: number, params: {
    xPercent: number,
    diff: number,

}) => {
    // console.log("🚀 ~ t ~ symbol:", candidate)
    const key = KLINE_INTERVAL + params.diff + params.xPercent
    if (!ResultsState.has(key)) ResultsState.set(key, {
        Er: undefined,
        breakOut: undefined,
        movingAverageX_KAMA: undefined,
    })

    const results = ResultsState.get(key)

    results[candidate.str] ||= { BE: 0, SL: 0, TS: 0, Above: 0, none: 0, params, AboveNn: 0 }

    const history = entries.find(e => e[0] === getKey(candidate.symbol))[1]
    const futureCandles = history.slice(subjectIndexStart + 1)

    const { c: entry, t } = history[history.length + subjectIndexStart].kline
    const xPercent = (history[history.length + subjectIndexStart].indicators.atr * params.xPercent)

    await GetKlineHistory(intervals[BOT_CONFIG.KLINE_INTERVAL].medium, { symbols: [candidate.symbol], UnConfirmed: true, limit: 10, debug: true, backTest: { end: t } })
    const MediumFrameState = coinsMap.get(getKey(candidate.symbol, intervals[BOT_CONFIG.KLINE_INTERVAL].medium))
    const l = MediumFrameState[MediumFrameState.length - 1].heiken.l


    const exitCandle = futureCandles.find((e) =>
        e.kline.l <= Math.min(l, entry - (xPercent / params.diff))
        || e.kline.h >= entry + xPercent
    )

    if (!exitCandle) {
        results[candidate.str].none++
        return
    }

    // const exitPeriod = exitCandle.kline.t - timestamp

    // results[candidate.str].periods.push(+(exitPeriod / 1000).toFixed(0))

    if (exitCandle.kline.h >= entry + xPercent) {


        results[candidate.str].BE++

        // console.log(futureCandles.findIndex((e) => e.kline.t === exitCandle.kline.t))
        // console.log(futureCandles
        //     .slice(futureCandles.findIndex((e) => e.kline.t === exitCandle.kline.t) + 1)
        //     .find((e) => !e.indicators?.ma?.ka?.s))

        const crossBackClose = futureCandles
            .slice(futureCandles.findIndex((e) => e.kline.t === exitCandle.kline.t) + 1)
            .find((e) => e.indicators.ma.e.s < e.indicators.ma.ka.s)
            ?.kline.c

        if (!crossBackClose)
            results[candidate.str].AboveNn++
        else if (crossBackClose > exitCandle.kline.c)
            results[candidate.str].Above++
    } else {
        // console.log('candidate.symbol', candidate.symbol)
        // console.log('candidate.symbol', new Date(exitCandle.kline.t))

        const candles = futureCandles.slice(0, futureCandles.findIndex((e) => e.kline.t === exitCandle.kline.t) + 1)
        const highest = candles.reduce((a, b) => Math.max(a, b.kline.h), 0);
        const lowest = candles.reduce((a, b) => Math.min(a, b.kline.l), 0);
        if (highest - lowest > xPercent)
            results[candidate.str].TS++
        else
            results[candidate.str].SL++

    }

}


    ; (async function () {
        // addObjectToFile("symbols", monitoredSymbols)

        // await fetchHistory(0)
        // await addObjectToFile(`data_${0}_${KLINE_INTERVAL}`, Array.from(coinsMap.entries()))
        const pages = 20

        for (let p = 0; p < pages; p++) {


            console.log("p", p)
            let data = (await ReadJsonFile(`data_${baseDate}_${p}_${KLINE_INTERVAL}`))
            if (!data) {
                await fetchHistory(p)
                await addObjectToFile(`data_${baseDate}_${p}_${KLINE_INTERVAL}`, Array.from(coinsMap.entries()))
                data = (await ReadJsonFile(`data_${baseDate}_${p}_${KLINE_INTERVAL}`))
            }
            entries = data[0] as [string, InstrumentsState[]][]

            await startBackTesting(0, p.toString())
        }
        // const resultsObject = Array.from(ResultsState.entries())
        // if (!resultsObject.length) {
        //     console.warn("no matches")
        //     process.exit()
        // }
        await addObjectToFile(`results_${KLINE_INTERVAL}`, Array.from(ResultsState.entries()))

        process.exit()

    })()




