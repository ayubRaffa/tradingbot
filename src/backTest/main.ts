import { GetKlineHistoryForTest, getSymbols, monitoredSymbols } from "api";
import { coinsMap } from "candles_Process";
import { BOT_CONFIG } from "config";
import { movingAverage_Kama2Strategy } from "strategies/ma";
import { Strategies } from "trades/types";
import { InstrumentsState, Intervals } from "types";
import { addObjectToFile, getKey, getSymbol, ReadJsonFile } from "utils";

const { KLINE_INTERVAL, INDICATORS_AVAILABLE_AT, INDICATORS_MAX_LOOkUP } = BOT_CONFIG
export const Candidates: { str: Strategies["name"], symbol: string }[] = []
const baseDate = 1765115917844
const historyLength = 3000
const nextBackTestPeriod = (interval: Intervals, next: number = 0) => baseDate - historyLength * +interval * 60 * 1000 * next


type r = Record<string, { BE?: number, SL?: number, none?: number, Above?: number, AboveNn: number, TS: number, params: object }>

const ResultsState = new Map<string, r>()

let entries: [string, InstrumentsState[]][] = null

const lengthForTest = historyLength - INDICATORS_AVAILABLE_AT - INDICATORS_MAX_LOOkUP


console.log('🚀 Starting back Monitor...\n');

async function fetchHistory(page: number = 0): Promise<boolean> {
    try {

        // Get initial symbols
        await getSymbols(true);


        // fetch history candles
        await GetKlineHistoryForTest(KLINE_INTERVAL, {
            end: nextBackTestPeriod(KLINE_INTERVAL, page),
        })


        console.log(`
  ${monitoredSymbols.length}
  `)

        return true


    } catch (error) {
        console.error("🚀 ~ startBackTesting ~ error:", error)

    }
}

async function startBackTesting(nextMin: number, slice: string) {

    if (lengthForTest === nextMin + 10) {
        const resultsObject = Array.from(ResultsState.entries())
        if (resultsObject.length) {
            resultsObject.map(e => {
                console.log("results", e[1])
            })
        }
        return
    }
    const subjectIndexStart = -lengthForTest + nextMin

    for await (const [key, c] of entries) {
        const subject = c.slice(0, subjectIndexStart)
        const symbol = getSymbol(key)

        if (!subject.length) {
            continue
        }
        if (!subject[subject.length - INDICATORS_MAX_LOOkUP]?.inds) {
            continue
        }

        const s = await movingAverage_Kama2Strategy(symbol, subject)



        if (s.length)
            s.forEach(e => { Candidates.push({ str: e, symbol }) });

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
                diff: 2,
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

};





const computeResults = async (candidate: typeof Candidates[0], subjectIndexStart: number, params: {
    xPercent: number,
    diff: number,

}) => {
    const key = KLINE_INTERVAL + params.diff + params.xPercent
    if (!ResultsState.has(key)) ResultsState.set(key, {})

    const results = ResultsState.get(key)

    results[candidate.str] ||= { BE: 0, SL: 0, TS: 0, Above: 0, none: 0, params, AboveNn: 0 }

    const history = entries.find(e => e[0] === getKey(candidate.symbol))[1]
    const futureCandles = history.slice(subjectIndexStart + 1)

    const { c: entry } = history[history.length + subjectIndexStart].k
    const xPercent = (history[history.length + subjectIndexStart].inds.atr * params.xPercent)



    const exitCandle = futureCandles.find((e) =>
        e.k.l <= entry - (xPercent / params.diff)
        || e.k.h >= entry + xPercent
    )

    if (!exitCandle) {
        results[candidate.str].none++
        return
    }



    if (exitCandle.k.h >= entry + xPercent) {


        results[candidate.str].BE++

        // console.log(futureCandles.findIndex((e) => e.k.t === exitCandle.k.t))
        // console.log(futureCandles
        //     .slice(futureCandles.findIndex((e) => e.k.t === exitCandle.k.t) + 1)
        //     .find((e) => !e.indicators?.ma?.ka?.s))

        const crossBackClose = futureCandles
            .slice(futureCandles.findIndex((e) => e.k.t === exitCandle.k.t) + 1)
            .find((e) => e.inds.ma.e.s < e.inds.ma.ka.s)
            ?.k.c

        if (!crossBackClose)
            results[candidate.str].AboveNn++
        else if (crossBackClose > exitCandle.k.c)
            results[candidate.str].Above++
    } else {

        const candles = futureCandles.slice(0, futureCandles.findIndex((e) => e.k.t === exitCandle.k.t) + 1)
        const highest = candles.reduce((a, b) => Math.max(a, b.k.h), 0);
        const lowest = candles.reduce((a, b) => Math.min(a, b.k.l), 0);
        if (highest - lowest > xPercent)
            results[candidate.str].TS++
        else
            results[candidate.str].SL++

    }

}


    ; (async function () {

        const pages = 29

        for (let p = pages; p >= 0; p--) {

            const key = `${baseDate}_${p}_${KLINE_INTERVAL}_${BOT_CONFIG.MA.KA.short.fast}_${BOT_CONFIG.MA.KA.short.slow}_${BOT_CONFIG.MA.KA.short.length}`

            console.log("p", p)
            let data = (await ReadJsonFile(key))
            if (!data) {
                await fetchHistory(p)
                await addObjectToFile(key, Array.from(coinsMap.entries()))
                data = (await ReadJsonFile(key))
            }
            entries = data[0] as [string, InstrumentsState[]][]

            await startBackTesting(0, p.toString())
        }
        await addObjectToFile(`results_${KLINE_INTERVAL}`, Array.from(ResultsState.entries()))
        process.exit()

    })()




