import { GetKlineHistory, getSymbols, loadCoinsInstruments } from "tradingbot_kline/api-client";
import { coinsMap } from "tradingbot_kline/candles_Process";
import { BOT_CONFIG } from "tradingbot_kline/config";
import { monitoredSymbols } from "tradingbot_kline/main";
import { ZeroTradesAvg } from "tradingbot_kline/regime";
import { oversoldStrategy } from "tradingbot_kline/strategies/boll";
import { movingAverageX3Strategy } from "tradingbot_kline/strategies/ma3";
import { Strategies } from "tradingbot_kline/trades/types";
import { getKey, getSymbol } from "tradingbot_kline/utils";


export const Candidates: { str: Strategies["name"], symbol: string }[] = []


async function startBackTesting(): Promise<void> {
    try {
        console.log('🚀 Starting back Monitor...\n');

        // Get initial symbols
        await getSymbols();


        if (monitoredSymbols.length === 0) {
            throw new Error('No symbols to monitor');
        }

        await loadCoinsInstruments();

        const now = Date.now()
        // Minus one day
        const oneDayAgo = now - 24 * 60 * 60 * 1000;

        // fetch history candles
        await GetKlineHistory(BOT_CONFIG.KLINE_INTERVAL, {
            debug: true,
            backTest: {
                start: oneDayAgo,
                end: oneDayAgo + 3 * 60 * 1000
            },
            limit: 100
        })

        console.log(`
  ${monitoredSymbols.length}
  `)
        // ${monitoredSymbols.toString()}
        console.log("second")

        if (monitoredSymbols.length === 0) {
            throw new Error('No symbols met the criteria');
        }


        let entries = Array.from(coinsMap.entries())


        entries = entries.filter(([k, c]) => {
            // const m = Market(c.map(e => e.heiken)).isNoisy
            if (ZeroTradesAvg(c.map(e => e.kline), 20) >= 0.8)
                return false

            const priceChangePct = c[c.length - 1].indicators.atr / c[c.length - 1].kline.close * 100

            return priceChangePct > 0.1 && priceChangePct < 0.8
        })

        // v = false


        console.info(`entries.length: ${entries.length} `);


        for await (const [key, c] of entries) {
            const symbol = getSymbol(key)


            const s = await movingAverageX3Strategy(symbol, c)
                || await oversoldStrategy(symbol, c)
            // || await movingAverageXStrategy(symbol, c)
            // || await testStrategy(symbol, c) await OverSoldStrategy(symbol, c)


            if (s) Candidates.push({ str: s, symbol });

            (["1", "3", "5", "15", "30", "60", "240"]).filter(e => e !== BOT_CONFIG.KLINE_INTERVAL).forEach(i => {
                coinsMap.delete(getKey(symbol, i))
            })


        }

        if (Candidates.length)
            decideInstrument(Candidates)

        Candidates.length = 0
        // const CandlesHistory = coinsMap.get(getKey(symbol))


    } catch (error) {
        console.error("🚀 ~ startBackTesting ~ error:", error)

    }
}

async function decideInstrument(candidates: typeof Candidates) {


    //*filter noisy regimes
    const instruments = candidates.map(c => {
        const history = coinsMap.get(getKey(c.symbol))
        const { indicators, kline } = history[history.length - 1]
        // const isNoisy = isNoisyMarket(history.map(e => e.heiken), c.symbol)
        return { atrPercent: indicators.atr / kline.close, candidate: c, turnOver: kline.volume * kline.close }
    })
    // .filter(e => !e.isNoisy)

    const { candidate } = instruments.sort((a, b) => b.turnOver - a.turnOver)[0]



    t(candidate.symbol)

}

const t = (symbol: string) => {
    const history = coinsMap.get(getKey(symbol))



}