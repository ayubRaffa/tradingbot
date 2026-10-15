import { InstrumentsState, Intervals, IntervalsBinance, Strategies } from "types";
import { addObjectToFile, combineValues, IntervalToMinutes, ReadJsonFile } from "utils";
import { ExitStrategiesV2, StrategiesV2, TPS, tradeCount } from "./strategies";
import { BOT_CONFIG } from "config";
import { assetStore, updateHistory } from "candles_Process";
import { GetBinanceKlineHistoryForTest, GetKlineHistoryForTest } from "./klineHistory";
import { filterBinanceSymbols, loadBinanceCoinsInstruments } from "trades/binance/api";

const { MAX_INDICATOR_PERIOD } = BOT_CONFIG
export let BACK_TEST_INTERVAL: Intervals | IntervalsBinance;
export const Candidates: { str: Strategies["name"], symbol: string, pch?: number }[] = []
const baseDate = 1791556230369
const historyLength = 3000
const nextBackTestPeriod = (interval: Intervals | IntervalsBinance, next: number = 0) => baseDate - historyLength * IntervalToMinutes(interval) * 60 * 1000 * next

function getKey(symbol: string, interval: string) { return `${interval}.${symbol}` }
function getSymbol(key: string) { return key.split(".")[1] }

type r = Record<string, { s: string, count?: { tp: number, sl: number, a: number, b: number }, BE?: number, SL?: number, Both?: number, none?: { none?: number, above?: number, below?: number }, params: { TP: number, SL: number } }>

const ResultsState = new Map<string, r>()

export let entries: [string, InstrumentsState[]][] = null

const lengthForTest = historyLength - MAX_INDICATOR_PERIOD

export let monitoredSymbols: string[] = [];


console.log('🚀 Starting back Monitor...\n');

async function getSymbols(key: "symbols" | "bns", minimal?: boolean) {
    const symbols = await ReadJsonFile(key) as string[]
    monitoredSymbols = minimal ? symbols.slice(0, 25) : symbols
    console.log("🚀 ~ getSymbols ~ monitoredSymbols:", monitoredSymbols)
    return
}

async function fetchHistory(page: number, minimal: boolean, exchange: "bn" | "by"): Promise<boolean> {
    try {

        // Get initial symbols



        // fetch history candles
        if (exchange === "bn") {
            await getSymbols("bns", minimal);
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
                    p: page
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
        ResultsState.clear()
        return
    }
    const subjectIndexStart = -lengthForTest + nextMin

    if (subjectIndexStart < -300 && subjectIndexStart > -2900) {
        // entries.sort((a, b) => {
        //     if (a[0] === `${BOT_CONFIG.BACK_TEST_INTERVAL}.BTCUSDT`) return -1;
        //     if (b[0] === `${BOT_CONFIG.BACK_TEST_INTERVAL}.BTCUSDT`) return 1;
        //     return 0;
        // });
        // console.log(entries[entries.length - 1][0])
        for (const [key, c] of entries) {

            const subject = c.slice(0, subjectIndexStart)
            if (!subject.length || subject.length < 100) continue
            const symbol = getSymbol(key)


            const s = await StrategiesV2(symbol, subject)

            if (s.length && s[0])
                s.forEach(e => {
                    Candidates.push({ str: e, symbol })
                });
        }
        // if (Candidates.slice(0).find((e) => e.symbol === "BTCUSDT"))

        if (Candidates.length) {
            Candidates.map(c => {
                computeResults(c, subjectIndexStart, {
                    p: 50,
                    base: "mean",
                    TP: .19,
                    SL: .05
                })
                computeResults(c, subjectIndexStart, {
                    p: 100,
                    base: "mean",
                    TP: .19,
                    SL: .05
                })
                computeResults(c, subjectIndexStart, {
                    p: 150,
                    base: "mean",
                    TP: .19,
                    SL: .05
                })
            })
        }
        Candidates.length = 0
    }

    await startBackTesting(nextMin + 1, slice)
};




const computeResults = async (candidate: typeof Candidates[0], subjectIndexStart: number, params: {
    SL: number,
    TP: number,
    base: "entry" | "atr" | "pch" | "mean",
    p: number

}) => {
    const key = BACK_TEST_INTERVAL + params.TP + params.SL + params.p + params.base
    if (!ResultsState.has(key)) ResultsState.set(key, {})

    const results = ResultsState.get(key)

    results[candidate.str] ||= {
        s: candidate.str,
        BE: 0,
        SL: 0,
        none: { above: 0, below: 0 },
        Both: 0,
        count: { tp: 0, sl: 0, a: 0, b: 0 },
        params,
    }

    const history = entries.find(e => e[0] === getKey(candidate.symbol, BACK_TEST_INTERVAL))[1]


    const futureCandles = history.slice(subjectIndexStart)

    // const { c: entry, o } = history[history.length + subjectIndexStart].k

    const { k, inds } = history[history.length + subjectIndexStart - 1]
    const entry = k.c
    const pch = Math.abs(k.c - k.o)
    const base = params.base === "entry"
        ? entry
        : params.base === "atr"
            ? inds.atr
            : params.base === "pch"
                ? pch : 0

    const xPercent = (base * params.SL)
    const xTp = (base * params.TP)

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


    const slice = futureCandles.slice(0, params.p)
    const lastCandle = slice[slice.length - 1]

    let exitCandle: InstrumentsState;

    if (params.base === "mean")
        slice.some((e, i) => {
            const result = ExitStrategiesV2(candidate.symbol, e.k.t, k.t)
            if (result === "sell") {
                exitCandle = e
                return true
            }

            // if (e.k.h >= TPS[`${candidate.symbol}.${k.t}.tp`]) {
            //     exitCandle = e
            //     return true
            // }
        })
    else
        slice.some((e, i) => {
            if (
                (e.k.h >= entry + xTp)
                ||
                (e.k.l <= entry - xPercent)

            ) {
                exitCandle = e
                return true
            }

        })

    if (!exitCandle) {
        // results[candidate.str].none++
        if (lastCandle.k.c <= entry) {
            // console.log(candidate.symbol)
            results[candidate.str].count.b++
            results[candidate.str].none.below = results[candidate.str].none.below + (entry - lastCandle.k.c) / entry + 0.002
        }
        else if (lastCandle.k.c > entry) {
            results[candidate.str].count.a++
            results[candidate.str].none.above = results[candidate.str].none.above + (lastCandle.k.c - entry) / entry - 0.002
        }
        else results[candidate.str].none.none++


    } else
        if (params.base === "mean") {
            if (exitCandle.k.h <= entry) {
                // console.log(candidate.symbol)
                results[candidate.str].SL = results[candidate.str].SL + ((entry - exitCandle.k.h) / entry) + 0.002
                results[candidate.str].count.sl++
            } else if (exitCandle.k.h > entry) {
                results[candidate.str].BE = results[candidate.str].BE + ((exitCandle.k.h - entry) / entry) - 0.002
                results[candidate.str].count.tp++

            }
            // results[candidate.str].BE = results[candidate.str].BE + ((TPS[`${candidate.symbol}.${k.t}.tp`] - entry) / entry) - 0.002
            // results[candidate.str].count.tp++
        } else {
            if (exitCandle.k.h >= entry + xTp
                && exitCandle.k.l <= entry - xPercent) {
                results[candidate.str].Both++

            } else
                if (exitCandle.k.l <= entry - xPercent) {
                    // console.log(candidate.symbol)
                    results[candidate.str].SL = results[candidate.str].SL + (xPercent) / entry + 0.002
                    results[candidate.str].count.sl++
                } else if (exitCandle.k.h >= entry + xTp) {

                    results[candidate.str].BE = results[candidate.str].BE + (xTp) / entry - 0.002
                    results[candidate.str].count.tp++

                } else {
                    results[candidate.str].none.none++
                }
        }

}




async function start() {
    BACK_TEST_INTERVAL = "1"
    const pages = 3
    const minimal = false
    const plus = false
    const binance = (/h|d|m/).test(BACK_TEST_INTERVAL)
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