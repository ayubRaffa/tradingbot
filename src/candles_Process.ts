import { BOT_CONFIG } from "./config";
import {
  calculateATR_Wilders,
  toHeikenAshy,
  getEMA,
  createTripleKAMAState,
  nextTripleKAMA,
  calculateEfficiencyRatio,
  computeBollingerBand,
  // createDualKAMAState,
  // nextDualKAMA,
} from "./indicators";
import { InstrumentsState, KlineAlert, OHLCT, TripleKAMAState } from "./types";

const { INDICATORS: { BB, EMA, ER, KAMA }, INDICATORS_AVAILABLE_AT, INDICATORS_MAX_LOOkUP } = BOT_CONFIG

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
        er: KAMA.SHORT.LENGTH,
        fast: KAMA.SHORT.FAST,
        slow: KAMA.SHORT.SLOW
      },
      p2: {
        er: KAMA.MEDIUM.LENGTH,
        fast: KAMA.MEDIUM.FAST,
        slow: KAMA.MEDIUM.SLOW
      },
      p3: {
        er: KAMA.LONG.LENGTH,
        fast: KAMA.LONG.FAST,
        slow: KAMA.LONG.SLOW
      },

    }));



  if (history.length >= INDICATORS_AVAILABLE_AT && !options?.omitIndicators) {
    const klinesHistory = history.map((e) => e.k).concat(kline); //history including the now kline

    const { c, h, l, o } = kline
    const { kama1, kama2, kama3 } = nextTripleKAMA(key, (c + h + l + o) / 4);
    const closes = klinesHistory.map((e) => e.c)

    history.push({
      k: kline,
      ha: toHeikenAshy(klinesHistory),
      inds: {
        bb: computeBollingerBand(closes, BB.LENGTH, BB.STD),
        er: calculateEfficiencyRatio(closes, ER),
        atr: calculateATR_Wilders(klinesHistory),
        ma: {
          e: {
            s: getEMA(klinesHistory, EMA.SHORT, history[history.length - 1]?.inds?.ma.e.s),
            m: getEMA(klinesHistory, EMA.MEDIUM, history[history.length - 1]?.inds?.ma.e.m),
            l: getEMA(klinesHistory, EMA.LONG, history[history.length - 1]?.inds?.ma.e.l),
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
