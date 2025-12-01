import { BOT_CONFIG } from "./config";
import {
  calculateATR_Wilders,
  toHeikenAshy,
  getEMA,
  computeKAMASimple,
  calculateEfficiencyRatio,
} from "./indicators";
import { InstrumentsState, KlineAlert, OHLCVT } from "./types";

const { MA, INDICATORS_AVAILABLE_AT } = BOT_CONFIG

export const coinsMap = new Map<string, InstrumentsState[]>();

export const klineAlerts = new Map<string, KlineAlert>();

export function updateHistory(
  key: string,
  kline: OHLCVT,
  options?: {
    omitHeiken?: boolean,
    limit?: number,
    backTest?: boolean
  }

) {
  if (!coinsMap.has(key)) {
    coinsMap.set(key, []);
  }

  const history = coinsMap.get(key);


  if (history.length >= INDICATORS_AVAILABLE_AT) {
    const klinesHistory = history.map((e) => e.kline).concat(kline); //history including the now kline
    const heiken = toHeikenAshy(klinesHistory)

    // const result = updateKAMAValue(btcKAMA, closePrice, {
    //   length: 20,
    //   fastLength: 2,
    //   slowLength: 30,
    //   mode: "raw"
    // });
    // console.log('key', key)
    // console.log('kline.t', new Date(kline.t))
    // console.log('short', computeKAMASimple({
    //   closes: klinesHistory.map(e => e.c), options: {
    //     fastLength: MA.KA.short.fast,
    //     slowLength: MA.KA.short.slow,
    //     length: MA.KA.short.length,
    //     mode: "log",
    //   }
    // }))
    // console.log('long', computeKAMASimple({
    //   closes: klinesHistory.map(e => e.c), options: {
    //     fastLength: MA.KA.long.fast,
    //     slowLength: MA.KA.long.slow,
    //     length: MA.KA.long.length,
    //     mode: "log",
    //   }
    // }))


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
            m: getEMA(klinesHistory, MA.E.medium, history[history.length - 1]?.indicators?.ma.e.m),
          },
          ka: {
            l: computeKAMASimple({
              closes: klinesHistory.map(e => e.c), options: {
                fastLength: MA.KA.long.fast,
                slowLength: MA.KA.long.slow,
                length: MA.KA.long.length,
                mode: "log",
              }
            }),
            s: computeKAMASimple({
              closes: klinesHistory.map(e => e.c), options: {
                fastLength: MA.KA.short.fast,
                slowLength: MA.KA.short.slow,
                length: MA.KA.short.length,
                mode: "log",
              }
            })
          },
        },
      },
    });
  } else if (!options?.omitHeiken) {
    const klinesHistory = history.map((e) => e.kline).concat(kline); //history including the now kline

    history.push({
      kline,
      heiken: toHeikenAshy(klinesHistory),
    });
  } else history.push({ kline });

  if (history.length > (options?.limit || BOT_CONFIG.LIMIT_HISTORY) * 1.1) {
    coinsMap.set(key, history.slice(10));
  }
}
