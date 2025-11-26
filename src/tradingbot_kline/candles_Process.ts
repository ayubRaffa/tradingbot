import { BOT_CONFIG } from "./config";
import {
  calculateATR_Wilders,
  toHeikenAshy,
  getEMA,
  computeBollingerBandVWMA,
  calculateEfficiencyRatio,
  getSMMA,
  computeKAMASimple,
  calcFDI,
  computeSqueeze,
} from "./indicators";
import { CoinMapData, KlineAlert, OHLCVT } from "./types";

const { MA, LIMIT_HISTORY, INDICATORS_AVAILABLE_AT } = BOT_CONFIG

export const coinsMap = new Map<string, CoinMapData[]>();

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
    const heiken = !options?.omitHeiken ? toHeikenAshy(klinesHistory) : undefined
    // const heikenHistory = history.map(e => e.heiken).concat(heiken).filter(e => e)
    const atr = calculateATR_Wilders(klinesHistory)
    // const { sqzHist } = computeSqueeze(klinesHistory, 30)

    const shortKama = computeKAMASimple({
      closes: klinesHistory.map(e => e.c), options: {
        fastLength: MA.KA.short.fast,
        slowLength: MA.KA.short.slow,
        length: MA.KA.short.length,
        mode: "raw",
      }
    })
    const longKama = computeKAMASimple({
      closes: klinesHistory.map(e => e.c), options: {
        fastLength: MA.KA.long.fast,
        slowLength: MA.KA.long.slow,
        length: MA.KA.long.length,
        mode: "raw",
      }
    })
    const mediumKama = computeKAMASimple({
      closes: klinesHistory.map(e => e.c), options: {
        fastLength: MA.KA.medium.fast,
        slowLength: MA.KA.medium.slow,
        length: MA.KA.medium.length,
        mode: "raw",
      }
    })
    // const fdi = calcFDI(klinesHistory.map(e => e.c), 30)
    history.push({
      kline,
      heiken,
      indicators: {
        er35: calculateEfficiencyRatio(klinesHistory.map(e => e.c), 35),
        er60: calculateEfficiencyRatio(klinesHistory.map(e => e.c), 60),
        // band: computeBollingerBandVWMA(klinesHistory, 150, 3.5),
        atr,
        // fdi,
        // ...calculateSupertrend(klinesHistory, atr, history[history.length - 2]?.indicators?.atr),
        // sqzHist,
        ma: {
          e: {
            s: getEMA(klinesHistory, MA.E.short, history[history.length - 1]?.indicators?.ma.e.s),
            m: getEMA(klinesHistory, MA.E.medium, history[history.length - 1]?.indicators?.ma.e.m),
            l: getEMA(klinesHistory, MA.E.long, history[history.length - 1]?.indicators?.ma.e.l),
          },
          ka: {
            l: longKama,
            m: mediumKama,
            s: shortKama
          },
          // sm: {
          //   l: getSMMA(klinesHistory, MA.SM.long, history[history.length - 1]?.indicators?.ma.sm.l),
          // }
        },
        // ma: {
        //   short: calculateSMA(klinesHistory, ma.short),
        //   medium: calculateSMA(klinesHistory, ma.medium),
        //   long: calculateSMA(klinesHistory, Math.min(LIMIT_HISTORY - 2, ma.long)),
        // }
      },
    });
  } else if (!options?.omitHeiken) {
    const klinesHistory = history.map((e) => e.kline).concat(kline); //history including the now kline

    history.push({
      kline,
      heiken: toHeikenAshy(klinesHistory),
    });
  } else history.push({ kline });

  if (history.length > (options?.limit || BOT_CONFIG.LIMIT_HISTORY) * 1.5) {
    coinsMap.set(key, history.slice(10));
  }
}
