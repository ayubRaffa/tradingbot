import { OHLCVT } from './types';
import { updateHistory, coinsMap } from './candles_Process';
import { getInterval, getKey, sleep } from './utils';
import { handleKlineUpdate } from 'Handlers';
import { ExecuteTrade } from './trades/trading';
import { traderBoy } from './alerts/telegram';
import { KamaV2Strategy } from './strategies/ma';
import { BOT_CONFIG } from 'config';
import { Strategies } from 'trades/types';


const Candidates: { str: Strategies["name"], key: string }[] = []
const a = []


export function processKlineRawData(res): string | null {
  if (!res.data[0].confirm) return null

  try {
    const topicParts = res.topic.split('.');
    const symbol = topicParts[2];
    const interval = topicParts[1];

    const kline = res.data[0];


    const isClosed = kline.confirm === true || kline.confirm === "true";
    if (!isClosed) return null


    if (!kline.close && !kline[4] || (!kline.high && !kline.h && !kline[2])) {
      traderBoy().send(`kline missing,${symbol} ${kline?.toString()}`)
      return null
    }

    const klineData: OHLCVT = {
      t: Number(kline.end || kline.t || kline[0] || 0),
      o: Number(kline.open ?? kline.o ?? kline[1] ?? 0),
      h: Number(kline.high ?? kline.h ?? kline[2] ?? 0),
      l: Number(kline.low ?? kline.l ?? kline[3] ?? 0),
      c: Number(kline.close ?? kline.c ?? kline[4] ?? 0),
      v: Number(kline.volume ?? kline.v ?? kline[5] ?? 0),
      // turnover: kline?.turnover,
      // confirm: Boolean(kline.confirm),
    };

    // Update history
    updateHistory(getKey(symbol, interval), klineData)

    if (interval === "1" && !a.includes(symbol)) {
      a.push(symbol);
      BOT_CONFIG.KLINE_INTERVALS
        .filter((int) => int !== "1")
        .forEach((int) => {
          (async function () {
            await sleep(+int > 5 ? 4000 : 2000)
            const s = symbol
            const i = int
            const k = getKey(s, i)
            const c = () => {
              const state = coinsMap.get(k)
              const state1m = coinsMap.get(getKey(s, "1"))
              try {
                handleKlineUpdate({
                  topic: `kline.${k}`,
                  data: [
                    {
                      close: state1m[state1m.length - 1].k.c,
                      high: state1m.slice(-i).sort((a, b) => b.k.h - a.k.h)[0].k.h,
                      low: state1m.slice(-i).sort((a, b) => a.k.l - b.k.l)[0].k.l,
                      open: state[state.length - 1].k.c,
                      end: state1m[state1m.length - 1].k.t,
                      volume: state1m.slice(-i).reduce((s, c) => s + c.k.v, 0),
                      confirm: true
                    }
                  ]
                })
              } catch (error) {
                console.error("🚀 ~ processKlineRawData ~ error:", error)
                console.log("🚀 ~ c ~ state:", state)
                console.log(k)
                console.log(i)

              }
            }
            c()
            setInterval(c, 1000 * 60 * +i);
          })()
        })
    }

    return interval
  } catch (error) {
    console.error('Error processing Kline data:', error);
    return null;
  }
}


export async function AnalyzeKline(intervals: string[]) {
  console.log("🚀 ~ AnalyzeKline ~ intervals:", intervals)
  try {

    const entries = Array.from(coinsMap.entries())
      .filter(([key, c]) => {
        if (!intervals.includes(getInterval(key))) return false
        // if (key.includes("1.")) return false
        // if (!key.includes("1")) {
        //     console.log(c[c.length - 1].inds)
        //     console.log(c[c.length - 1].k)
        //     console.log(key)
        // }
        // if (!c[c.length - 1].inds.atr) {
        //     console.log("🚀 ~ AnalyzeKline ~ key:", key)
        //     console.log("🚀 ~ AnalyzeKline ~ c[c.length - 1].inds.atr:", c[c.length - 1].inds)
        //     console.log("🚀 ~ AnalyzeKline ~ c[c.length - 1].inds.atr:", c[c.length - 1].k)
        // }
        return true
        // const priceChangePct = c[c.length - 1].inds.atr / c[c.length - 1].k.c * 100
        // return priceChangePct > 0.05
      })


    console.info(`entries.length: ${entries.length} `);


    for await (const [key, c] of entries) {

      const s = await KamaV2Strategy(key, c)

      if (s) Candidates.push({ str: s, key });

    }
    if (Candidates.length)
      for (let i = 0; i < Candidates.length; i++) {
        const c = Candidates[i]
        await ExecuteTrade(c.key, c.str)
      }

    Candidates.length = 0


  } catch (error) {
    await traderBoy().send(`error at analyze kline ${error?.message}`)
  }
}

