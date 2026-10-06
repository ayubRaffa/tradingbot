import { BOT_CONFIG } from "./config";
import {
  calculateATR_Wilders,
} from "./indicators";
import { InstrumentsState, OHLCT, TripleKAMAState } from "./types";
import { getInterval } from "utils";

const { LIMIT_HISTORY, MAX_INDICATOR_PERIOD, INDICATORS: { KAMA } } = BOT_CONFIG

export const assetStore = new Map<string, InstrumentsState[]>();


// Global container for all KAMA states (per instrument, per timeframe, etc.)
// export const KAMA_STORE = new Map<string, DualKAMAState>();
export const tripleKamaStore = new Map<string, TripleKAMAState>()


export function updateHistory(
  key: string,
  kline: OHLCT,
  options?: {
    omitIndicators?: boolean,
    limit?: number,
    backTest?: boolean
  }

) {
  // if (key.includes("undefined")) {
  //   console.log("🚀 ~ updateHistory ~ kline:", kline)
  //   process.exit()
  // }
  if (!assetStore.has(key)) assetStore.set(key, []);


  const history = assetStore.get(key);

  // if (!tripleKamaStore.has(key) && !options?.omitIndicators)
  //   tripleKamaStore.set(key, createTripleKAMAState({
  //     p1: {
  //       er: KAMA.SHORT.LENGTH,
  //       fast: KAMA.SHORT.FAST,
  //       slow: KAMA.SHORT.SLOW
  //     },
  //     p2: {
  //       er: KAMA.MEDIUM.LENGTH,
  //       fast: KAMA.MEDIUM.FAST,
  //       slow: KAMA.MEDIUM.SLOW
  //     },
  //     p3: {
  //       er: KAMA.LONG.LENGTH,
  //       fast: KAMA.LONG.FAST,
  //       slow: KAMA.LONG.SLOW
  //     },

  //   }));


  // const limit = options?.backTest ?
  //   MAX_INDICATOR_PERIOD :
  //   options?.limit
  //     ? 14
  //     :  getInterval(key) === BOT_CONFIG.INTERVALS.BN[0] ? BOT_CONFIG.LIMIT_HISTORY - 3 : BOT_CONFIG.MAX_INDICATOR_PERIOD - 3
  const limit = 14

  if (history.length >= limit) {
    const klinesHistory = history.map((e) => e.k).concat(kline); //history including the now kline

    // const { c, h, l, o } = kline
    // const emaS = getEMA(klinesHistory, EMA.SHORT, history[history.length - 1]?.inds?.ma.e.s)

    // const { kama1, kama2, kama3 } = nextTripleKAMA(key, c);
    // const closes = klinesHistory.map((e) => e.c)
    const atr = calculateATR_Wilders(klinesHistory)
    // const atr10 = calculateATR_Wilders(klinesHistory, 10)

    history.push({
      k: kline,
      // erRange: rangeEfficiencyRatio(klinesHistory, 30),
      // ha: toHeikenAshy(klinesHistory),
      inds: {
        atr,
        // atr10,
        // ma: {
        //   // e: {
        //   //   s: emaS,
        //   //   m: getEMA(klinesHistory, EMA.MEDIUM, history[history.length - 1]?.inds?.ma.e.m),
        //   //   l: getEMA(klinesHistory, EMA.LONG, history[history.length - 1]?.inds?.ma.e.l),
        //   // },
        //   ka: {
        //     l: kama3,
        //     m: kama2,
        //     s: kama1
        //   },
        // },
      }
    });
  } else {
    // console.count("second")
    // console.log(key)
    // console.log(history.length)
    // const klinesHistory = history.map((e) => e.k).concat(kline); //history including the now kline
    history.push({
      k: kline,
      // ha: toHeikenAshy(klinesHistory),
    });
  }

  if (!options?.backTest) {
    assetStore.set(key, history.slice(-LIMIT_HISTORY));

  } else if (history.length > options?.limit) {

    assetStore.set(key, history.slice(1));
  }


}
