import { BOT_CONFIG } from "./config";
import {
  calculateATR_Wilders,
  toHeikenAshy,
  getEMA,
  createTripleKAMAState,
  nextTripleKAMA,
  calculateEfficiencyRatio,
  computeBollingerBand,
  calculateATRPercentile,
  rangeEfficiencyRatio,
  // createDualKAMAState,
  // nextDualKAMA,
} from "./indicators";
import { InstrumentsState, OHLCT, TripleKAMAState } from "./types";

const { INDICATORS: { BB, EMA, ERl, erRange, ERsss, ERxs, ERxxs, KAMA }, INDICATORS_AVAILABLE_AT, INDICATORS_MAX_LOOkUP } = BOT_CONFIG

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
  if (!assetStore.has(key)) {
    assetStore.set(key, []);
  }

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



  if (history.length >= INDICATORS_AVAILABLE_AT && !options?.omitIndicators) {
    const klinesHistory = history.map((e) => e.k).concat(kline); //history including the now kline

    // const { c, h, l, o } = kline
    // const { kama1, kama2, kama3 } = nextTripleKAMA(key, kline.c);
    // const closes = klinesHistory.map((e) => e.c)
    const atr = calculateATR_Wilders(klinesHistory)



    history.push({
      k: kline,
      // ha: toHeikenAshy(klinesHistory),
      inds: {
        // bb: computeBollingerBand(closes, BB.LENGTH, BB.STD),
        // atrPrct: calculateATRPercentile(history.map((e) => e?.inds?.atr).filter((e) => e).slice(-20, -1), atr),
        // er: calculateEfficiencyRatio(closes, ER),
        // ers: calculateEfficiencyRatio(closes, ERs),
        // erxs: calculateEfficiencyRatio(closes, ERxs),
        // erxxs: calculateEfficiencyRatio(closes, ERxxs),
        // ersss: calculateEfficiencyRatio(closes, ERsss),
        // erss: calculateEfficiencyRatio(closes, ERss),
        // erm: calculateEfficiencyRatio(closes, ERm),
        // erl: calculateEfficiencyRatio(closes, ERl),
        // erll: calculateEfficiencyRatio(closes, ERll),
        atr,
        // erRange30: rangeEfficiencyRatio(klinesHistory, 30),
        // erRange20: rangeEfficiencyRatio(klinesHistory, 20),
        // erRange10: rangeEfficiencyRatio(klinesHistory, 10),
        // erRange50: rangeEfficiencyRatio(klinesHistory, 50),
        // erRange75: rangeEfficiencyRatio(klinesHistory, 75),
        // aatr: calculateATR_Wilders(klinesHistory.filter((e) => e.h - e.l)) || atr,
        // ma: {
        //   e: {
        //     s: getEMA(klinesHistory, EMA.SHORT, history[history.length - 1]?.inds?.ma.e.s),
        //     // m: getEMA(klinesHistory, EMA.MEDIUM, history[history.length - 1]?.inds?.ma.e.m),
        //     // l: getEMA(klinesHistory, EMA.LONG, history[history.length - 1]?.inds?.ma.e.l),
        //   },
        //   // ka: {
        //   //   l: kama3,
        //   //   m: kama2,
        //   //   s: kama1
        //   // },
        // },
      }
    });
  } else {
    const klinesHistory = history.map((e) => e.k).concat(kline); //history including the now kline

    history.push({
      k: kline,
      ha: toHeikenAshy(klinesHistory),
    });
  }

  if (!options?.backTest) {
    assetStore.set(key, history.slice(-INDICATORS_MAX_LOOkUP - INDICATORS_AVAILABLE_AT));
  } else if (history.length > options?.limit) {
    assetStore.set(key, history.slice(1));
  }
}
