import { InstrumentsState, Intervals, IntervalsBinance, Strategies } from "types";
import { addObjectToFile, combineValues, getKey, getSymbol, IntervalToMinutes, ReadJsonFile } from "utils";
import { StrategiesV2 } from "./strategies";
import { BOT_CONFIG } from "config";
import { assetStore, updateHistory } from "candles_Process";
import { GetBinanceKlineHistoryForTest } from "trades/binance/api";
import { GetKlineHistoryForTest } from "trades/bybit/api";

const { INDICATORS_AVAILABLE_AT, INDICATORS_MAX_LOOkUP, BACK_TEST_INTERVAL } = BOT_CONFIG
export const Candidates: { str: Strategies["name"], symbol: string }[] = []
const baseDate = 1775514688255
const historyLength = 3000
const nextBackTestPeriod = (interval: Intervals | IntervalsBinance, next: number = 0) => baseDate - historyLength * IntervalToMinutes(interval) * 60 * 1000 * next


type r = Record<string, { s: string, BE?: number, SL?: number, Both?: number, none?: { none?: number, above?: number, below?: number }, params: { TP: number, xPercent: number } }>

const ResultsState = new Map<string, r>()

let entries: [string, InstrumentsState[]][] = null

const lengthForTest = historyLength - INDICATORS_AVAILABLE_AT - INDICATORS_MAX_LOOkUP

export let monitoredSymbols: string[] = [];


console.log('🚀 Starting back Monitor...\n');

async function getSymbols(key: "symbols" | "binance_sym", minimal?: boolean) {
    const symbols = await ReadJsonFile(key) as string[]
    monitoredSymbols = minimal ? symbols.slice(0, 50) : symbols
    console.log("🚀 ~ getSymbols ~ monitoredSymbols:", monitoredSymbols)
    return
}

async function fetchHistory(page: number, minimal: boolean, exchange: "bn" | "by"): Promise<boolean> {
    try {

        // Get initial symbols



        // fetch history candles
        if (exchange === "bn") {
            await getSymbols("binance_sym", minimal);
            await GetBinanceKlineHistoryForTest(
                BACK_TEST_INTERVAL as IntervalsBinance,
                monitoredSymbols,
                {
                    end: nextBackTestPeriod(BACK_TEST_INTERVAL, page),
                    p: page,
                })
        }
        else {
            await getSymbols("symbols", minimal);
            await GetKlineHistoryForTest(
                BACK_TEST_INTERVAL as Intervals,
                monitoredSymbols,
                {
                    end: nextBackTestPeriod(BACK_TEST_INTERVAL, page),
                })
        }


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
                console.log("results : ")
                Object.values(e[1]).forEach(value => {
                    console.log(value)
                    // const winRate = value.BE / (value.BE + value.SL) * 100
                    // console.log("winRate", +winRate.toFixed(4))
                    // const R = (value.params.TP / value.params.xPercent * winRate / 100) - (1 - (winRate / 100))
                    // console.log("R:", +(R).toFixed(4))

                });
            })
        }
        return
    }
    const subjectIndexStart = -lengthForTest + nextMin

    if (subjectIndexStart < -100) {

        for (const [key, c] of entries) {

            const subject = c.slice(0, subjectIndexStart)
            if (!subject.length || subject.length < 100) continue
            const symbol = getSymbol(key)


            const s = await StrategiesV2(symbol, subject)

            if (s.length && s[0])
                s.forEach(e => { Candidates.push({ str: e, symbol }) });
        }

        if (Candidates.length) {
            Candidates.map(c => {


                computeResults(c, subjectIndexStart, {
                    TP: .25,
                    xPercent: 1,
                })
                computeResults(c, subjectIndexStart, {
                    TP: .25,
                    xPercent: .5,
                })
            })
        }
        Candidates.length = 0
    }

    await startBackTesting(nextMin + 1, slice)
};





const computeResults = async (candidate: typeof Candidates[0], subjectIndexStart: number, params: {
    xPercent: number,
    TP: number,
    // a?: any

}) => {
    const key = BACK_TEST_INTERVAL + params.TP + params.xPercent
    if (!ResultsState.has(key)) ResultsState.set(key, {})

    const results = ResultsState.get(key)

    results[candidate.str] ||= {
        s: candidate.str,
        BE: 0,
        SL: 0,
        none: { above: 0, below: 0 },
        Both: 0,
        params,
    }

    const history = entries.find(e => e[0] === getKey(candidate.symbol, BACK_TEST_INTERVAL))[1]


    const futureCandles = history.slice(subjectIndexStart + 0)

    // const { c: entry, o } = history[history.length + subjectIndexStart].k

    const { k, inds } = history[history.length + subjectIndexStart - 1]
    const entry = k.c /* * (1.004) */
    const pch = Math.abs(k.c - k.o)

    const xPercent = (pch * params.xPercent)
    const xTp = (pch * params.TP)

    // xPercent = Math.min(xPercent, LL)

    // const exitCandle = futureCandles.slice(2, 200).find((e, i) => {
    //     if (
    //         e.inds.ma.ka.s > e.inds.ma.ka.l
    //         && futureCandles[i - 1].inds.ma.ka.l > futureCandles[i - 1].inds.ma.ka.s
    //     )
    //         return true
    //     else return i === 199
    // }
    // )
    const slice = futureCandles.slice(0, 20)

    let exitCandle: InstrumentsState;

    slice.some((e, i) => {
        if (i > 0) {
            if (
                // (e.inds.ma.ka.s > e.inds.ma.ka.m
                //     // && e.k.c < entry
                // )
                // ||
                // (e.inds.ma.ka.s < e.inds.ma.ka.m
                //     && e.k.c > entry * 1.004
                // )
                // ||
                (e.k.h >= entry + xTp)
                // ||
                // (e.inds.ma.e.s < e.inds.ma.e.m
                //     && e.k.h > entry + xTp / 3
                // )
                ||
                (e.k.l <= entry - xPercent)
                // ||
                // (params.a && (e.k.h - entry) / entry > .05)
                // ||
                // ( (-e.k.l + entry) / entry > .05)
                // ||
                // (e.inds.ma.ka.l < e.inds.ma.ka.m
                //     && slice[i - 1].inds.ma.ka.m < slice[i - 1].inds.ma.ka.l)
                // ||
                // (e.inds.ma.ka.m < e.inds.ma.ka.s
                //     && slice[i - 1].inds.ma.ka.s < slice[i - 1].inds.ma.ka.m)
                // ||
                // (e.inds.ma.ka.l < e.inds.ma.ka.s
                //     && slice[i - 1].inds.ma.ka.s < slice[i - 1].inds.ma.ka.l)

            ) {
                exitCandle = e
                return true
            }
        }
    })


    if (!exitCandle) {
        // results[candidate.str].none++
        const lastCandle = slice[slice.length - 1]
        if (lastCandle.k.c <= entry)
            results[candidate.str].none.below = results[candidate.str].none.below + (entry - lastCandle.k.c) / entry
        else if (lastCandle.k.c > entry)
            results[candidate.str].none.above = results[candidate.str].none.above + (lastCandle.k.c - entry) / entry
        else results[candidate.str].none.none++


    } else
        // if (exitCandle.k.h >= entry + xTp
        //     && exitCandle.k.l <= Math.max(entry - xPercent, 0)) {
        //     results[candidate.str].Both++

        // } else
        if (exitCandle.k.c > entry) {
            results[candidate.str].BE = results[candidate.str].BE + (exitCandle.k.h - entry) / entry

        } else {
            results[candidate.str].SL = results[candidate.str].SL + (entry - exitCandle.k.l) / entry

        }

}




async function start() {
    const pages = 3
    const minimal = false
    const plus = false
    const binance = (/h|d|m/).test(BOT_CONFIG.BACK_TEST_INTERVAL)
    console.log("🚀 ~ start ~ binance:", binance)


    for (let p = pages; p >= 0; p--) {
        const { INDICATORS } = BOT_CONFIG

        const key = `${binance ? "bn_" : ""}${baseDate}_${p}_${combineValues({ BACK_TEST_INTERVAL, INDICATORS })}${plus ? "+" : minimal ? "_min" : ""}`
        console.log(key)
        console.log("<----------p--------->", p)
        let data = await ReadJsonFile(key)
        // process.exit()
        if (!data) {
            await fetchHistory(p, minimal, binance ? "bn" : "by")
            await addObjectToFile(key, Array.from(assetStore.entries()))
            data = (await ReadJsonFile(key))
        }
        entries = data[0] as [string, InstrumentsState[]][]
        console.log("🚀 ~ start ~ entries:", entries.length)

        await startBackTesting(0, p.toString())
    }
    await addObjectToFile(`results_${BACK_TEST_INTERVAL}_${baseDate}`, Array.from(ResultsState.entries()))
    process.exit()

}




//


// const { INDICATORS } = BOT_CONFIG

// const key = `${baseDate}_${0}_${combineValues({ BACK_TEST_INTERVAL, INDICATORS })}`

// a((await ReadJsonFile(key))[0], key)


start()
