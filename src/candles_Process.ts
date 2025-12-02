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

    // if (history.length === BOT_CONFIG.LIMIT_HISTORY) {

    //   console.log('key', key)
    //   console.log('kline.t', new Date(kline.t))
    //   console.log('short', computeKAMALast({
    //     closes: klinesHistory.map(e => e.c),
    //     fast: MA.KA.short.fast,
    //     slow: MA.KA.short.slow,
    //     length: MA.KA.short.length,
    //   }))
    //   console.log('long', computeKAMALast({
    //     closes: klinesHistory.map(e => e.c),
    //     fast: MA.KA.long.fast,
    //     slow: MA.KA.long.slow,
    //     length: MA.KA.long.length,
    //   }))

    //   console.log('short', computeDualKAMA({
    //     closes: klinesHistory.map(e => e.c),
    //     fastS: MA.KA.short.fast,
    //     fastL: MA.KA.long.fast,
    //     slowS: MA.KA.short.slow,
    //     slowL: MA.KA.long.slow,
    //     cS: MA.KA.short.length,
    //     cL: MA.KA.long.length,
    //     useLog: false
    //   }))


    // }

    const { kamaL, kamaS } = computeDualKAMA({
      closes: klinesHistory.map(e => e.c),
      fastS: MA.KA.short.fast,
      fastL: MA.KA.long.fast,
      slowS: MA.KA.short.slow,
      slowL: MA.KA.long.slow,
      cS: MA.KA.short.length,
      cL: MA.KA.long.length,
      useLog: false
    })




    history.push({
      kline,
      heiken,
      indicators: {
        er50: calculateEfficiencyRatio(klinesHistory.map((e) => e.c), 50),
        er35: calculateEfficiencyRatio(klinesHistory.map((e) => e.c), 35),
        atr: calculateATR_Wilders(klinesHistory),
        ma: {
          e: {
            s: getEMA(klinesHistory, MA.E.short, history[history.length - 1]?.indicators?.ma.e.s),
            m: getEMA(klinesHistory, MA.E.medium, history[history.length - 1]?.indicators?.ma.e.m),
          },
          ka: {
            l: kamaL,
            s: kamaS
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
