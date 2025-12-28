import { BOT_CONFIG } from "./config";
import {
  calculateATR_Wilders,
  toHeikenAshy,
  getEMA,
  createTripleKAMAState,
  nextTripleKAMA,
  calculateEfficiencyRatio,
  // createDualKAMAState,
  // nextDualKAMA,
} from "./indicators";
import { DualKAMAState, InstrumentsState, KlineAlert, OHLCT, TripleKAMAState } from "./types";

const { MA, INDICATORS_AVAILABLE_AT, INDICATORS_MAX_LOOkUP } = BOT_CONFIG

export const coinsMap = new Map<string, InstrumentsState[]>();

export const klineAlerts = new Map<string, KlineAlert>();

// Global container for all KAMA states (per instrument, per timeframe, etc.)
// export const KAMA_STORE = new Map<string, DualKAMAState>();
export const tripleKAMAMap = new Map<string, TripleKAMAState>()


export function updateHistory(
  key: string,
  kline: OHLCT,
  options?: {
    omitIndicators?: boolean,
    limit?: number,
    backTest?: boolean
  }

) {
  if (!coinsMap.has(key)) {
    coinsMap.set(key, []);
  }

  const history = coinsMap.get(key);

  if (!tripleKAMAMap.has(key) && !options?.omitIndicators)
    tripleKAMAMap.set(key, createTripleKAMAState({
      p1: {
        er: MA.KA.short.length,
        fast: MA.KA.short.fast,
        slow: MA.KA.short.slow
      },
      p2: {
        er: MA.KA.medium.length,
        fast: MA.KA.medium.fast,
        slow: MA.KA.medium.slow
      },
      p3: {
        er: MA.KA.long.length,
        fast: MA.KA.long.fast,
        slow: MA.KA.long.slow
      },

    }));



  if (history.length >= INDICATORS_AVAILABLE_AT && !options?.omitIndicators) {
    const klinesHistory = history.map((e) => e.k).concat(kline); //history including the now kline

    const { c, h, l, o } = kline
    const { kama1, kama2, kama3 } = nextTripleKAMA(key, (c + h + l + o) / 4);


    history.push({
      k: kline,
      ha: toHeikenAshy(klinesHistory),
      inds: {
        er10: calculateEfficiencyRatio(klinesHistory.map((e) => e.c), 10),
        er14: calculateEfficiencyRatio(klinesHistory.map((e) => e.c), 14),
        er20: calculateEfficiencyRatio(klinesHistory.map((e) => e.c), 20),
        atr: calculateATR_Wilders(klinesHistory),
        ma: {
          e: {
            s: getEMA(klinesHistory, MA.E.short, history[history.length - 1]?.inds?.ma.e.s),
            l: getEMA(klinesHistory, MA.E.long, history[history.length - 1]?.inds?.ma.e.l),
            m: getEMA(klinesHistory, MA.E.medium, history[history.length - 1]?.inds?.ma.e.m),
          },
          ka: {
            l: kama3,
            m: kama2,
            s: kama1
          },
        },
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
    coinsMap.set(key, history.slice(-INDICATORS_MAX_LOOkUP - INDICATORS_AVAILABLE_AT));
  } else if (history.length > options?.limit) {
    coinsMap.set(key, history.slice(1));
  }
}
