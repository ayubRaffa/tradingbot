import { GetKlineHistory, getSymbols, monitoredSymbols } from "tradingbot_kline/api";
import { coinsMap } from "tradingbot_kline/candles_Process";
import { BOT_CONFIG } from "tradingbot_kline/config";
import { ZeroTradesAvg } from "tradingbot_kline/regime";
import { oversoldStrategy } from "tradingbot_kline/strategies/boll";
import { movingAverageX3Strategy } from "tradingbot_kline/strategies/ma3";
import { Strategies } from "tradingbot_kline/trades/types";
import { addObjectToFile, getKey, getSymbol, WriteTextFile } from "tradingbot_kline/utils";


export const Candidates: { str: Strategies["name"], symbol: string }[] = []
const baseDate = 1763323397148
const start = baseDate - 3 * 24 * 60 * 60 * 1000 // 16 _ 11


const results: Record<Strategies["name"], { BE: number, SL: number }> | null = null


console.log('🚀 Starting back Monitor...\n');

async function fetchHistory(): Promise<boolean> {
    try {

        // Get initial symbols
        await getSymbols();


        if (!monitoredSymbols.length) {
            throw new Error('No symbols to monitor');
        }


        // Minus one day

        // fetch history candles
        await GetKlineHistory(BOT_CONFIG.KLINE_INTERVAL, {
            debug: true,
            backTest: {
                start,
                end: start + 24 * 60 * 60 * 1000,
            },
            limit: 1000

        })

        WriteTextFile(baseDate.toString(), JSON.stringify(Array.from(coinsMap.entries())))
        process.exit()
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

async function startBackTesting(nextMin: number = 0) {
    const entries = Array.from(coinsMap.entries())/* .filter(([k, c]) => {
            // const m = Market(c.map(e => e.heiken)).isNoisy
            if (ZeroTradesAvg(c.map(e => e.kline), 20) >= 0.8)
                return false

            const priceChangePct = c[c.length - 1].indicators.atr / c[c.length - 1].kline.c * 100

            return priceChangePct > 0.1 && priceChangePct < 0.8
        }) */



    // console.info(`entries.length: ${entries.length} `);
    const lengthForTest = 1000 - BOT_CONFIG.LIMIT_HISTORY

    if (lengthForTest === nextMin + 10) {
        console.log("results", results)
        process.exit()
    }
    const subjectIndexStart = -lengthForTest + nextMin

    for await (const [key, c] of entries) {
        const subject = c.slice(0, subjectIndexStart)
        const symbol = getSymbol(key)


        const s = await movingAverageX3Strategy(symbol, subject, start + (BOT_CONFIG.LIMIT_HISTORY + nextMin) * 60 * 1000)
        // || await oversoldStrategy(symbol, subject, start)
        // || await movingAverageXStrategy(symbol, c)
        // || await testStrategy(symbol, c) await OverSoldStrategy(symbol, c)


        if (s) Candidates.push({ str: s, symbol });

        (["1", "3", "5", "15", "30", "60", "240"]).filter(e => e !== BOT_CONFIG.KLINE_INTERVAL).forEach(i => {
            coinsMap.delete(getKey(symbol, i))
        })


    }

    if (Candidates.length) {
        decideInstrument(Candidates, subjectIndexStart)
    }
    Candidates.length = 0
    startBackTesting(nextMin + 1)

    // const CandlesHistory = coinsMap.get(getKey(symbol))
};

async function decideInstrument(candidates: typeof Candidates, subjectIndexStart: number) {
    console.log("🚀 ~ decideInstrument ~ candidates:", candidates)


    //*filter noisy regimes
    const instruments = candidates.map(c => {
        const history = coinsMap.get(getKey(c.symbol))
        const { indicators, kline } = history[history.length - 1]
        // const isNoisy = isNoisyMarket(history.map(e => e.heiken), c.symbol)
        return { atrPercent: indicators.atr / kline.c, candidate: c, turnOver: kline.v * kline.c }
    })
    // .filter(e => !e.isNoisy)

    const { candidate } = instruments.sort((a, b) => b.turnOver - a.turnOver)[0]



    computeResults(candidate, subjectIndexStart)

}



const computeResults = (candidate: typeof Candidates[0], subjectIndexStart: number) => {
    console.log("🚀 ~ t ~ symbol:", candidate.symbol)
    const history = coinsMap.get(getKey(candidate.symbol))
    console.log("🚀 ~ t ~ history:", history.length)


    const exitCandle = history.slice(subjectIndexStart).find(e =>
        e.kline.l <= history[history.length + subjectIndexStart].kline.c + (e.indicators.atr * 5)
        || e.kline.h >= history[history.length + subjectIndexStart].kline.c - (e.indicators.atr * 5)
        || e.kline.l <= history[history.length + subjectIndexStart].kline.c + (e.indicators.atr * 5) * 2

    )

    results[candidate.str] ||= { BE: 0, SL: 0 }

    if (exitCandle.kline.l <= history[history.length + subjectIndexStart].kline.c) {
        results[candidate.str].BE++
    } else
        results[candidate.str].SL++

}

(async function () {
    const isFetched = await fetchHistory()
    if (isFetched) {
        startBackTesting()
    }
})()






function getRandomTimestamp(): number {
    const now = Date.now() - 24 * 60 * 60 * 1000;
    const NDaysAgo = now - 2 * 24 * 60 * 60 * 1000; // milliseconds in 2 days
    const randomTime = Math.random() * (now - NDaysAgo) + NDaysAgo;
    return +randomTime.toFixed(0);
}