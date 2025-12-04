import { BOT_CONFIG } from "./config";
import {
  calculateATR_Wilders,
  toHeikenAshy,
  getEMA,
  computeKAMASimple,
  calculateEfficiencyRatio,
  computeKAMA_TV,
  computeKAMALast,
  computeDualKAMA,
  createDualKAMAState,
  nextDualKAMA,
} from "./indicators";
import { DualKAMAState, InstrumentsState, KlineAlert, OHLCVT } from "./types";

const { MA, INDICATORS_AVAILABLE_AT, INDICATORS_MAX_LOOkUP } = BOT_CONFIG

export const coinsMap = new Map<string, InstrumentsState[]>();

export const klineAlerts = new Map<string, KlineAlert>();

// Global container for all KAMA states (per instrument, per timeframe, etc.)
export const KAMA_STORE = new Map<string, DualKAMAState>();


export function updateHistory(
  key: string,
  kline: OHLCVT,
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

  if (!KAMA_STORE.has(key))
    KAMA_STORE.set(key, createDualKAMAState({
      fastS: MA.KA.short.fast,
      fastL: MA.KA.long.fast,
      slowS: MA.KA.short.slow,
      slowL: MA.KA.long.slow,
      cS: MA.KA.short.length,
      cL: MA.KA.long.length,
      useLog: false
    }));



  if (history.length >= INDICATORS_AVAILABLE_AT && !options?.omitIndicators) {
    const klinesHistory = history.map((e) => e.kline).concat(kline); //history including the now kline
    const heiken = toHeikenAshy(klinesHistory)



    const { KamaL, KamaS } = nextDualKAMA(key, kline.c);


    history.push({
      kline,
      heiken,
      indicators: {
        // er50: calculateEfficiencyRatio(klinesHistory.map((e) => e.c), 50),
        // er35: calculateEfficiencyRatio(klinesHistory.map((e) => e.c), 35),
        atr: calculateATR_Wilders(klinesHistory),
        ma: {
          e: {
            s: getEMA(klinesHistory, MA.E.short, history[history.length - 1]?.indicators?.ma.e.s),
            // m: getEMA(klinesHistory, MA.E.medium, history[history.length - 1]?.indicators?.ma.e.m),
          },
          ka: {
            l: KamaL,
            s: KamaS
          },
        },
      }
    });
  } else {
    const klinesHistory = history.map((e) => e.kline).concat(kline); //history including the now kline

    history.push({
      kline,
      heiken: toHeikenAshy(klinesHistory),
    });
  }

  if (!options?.backTest) {
    coinsMap.set(key, history.slice(-INDICATORS_MAX_LOOkUP - INDICATORS_AVAILABLE_AT));
  } else if (history.length > options?.limit) {
    coinsMap.set(key, history.slice(1));
  }
}
