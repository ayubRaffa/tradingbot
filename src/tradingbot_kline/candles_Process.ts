import { BOT_CONFIG } from "./config";
import {
  computeBollingerBand,
  computeADX,
  calculateATR_Wilders,
  toHeikenAshi,
  calculateSMA,
  calculateEMA,
} from "./indicators";
import { CoinMapData, KlineAlert, KlineData } from "./types";

export const coinsMap = new Map<string, CoinMapData[]>();

export const klineAlerts = new Map<string, KlineAlert>();

export function updateHistory(
  key: string,
  kline: KlineData,
  omitHeiken?: boolean,
) {
  if (!coinsMap.has(key)) {
    coinsMap.set(key, []);
  }

  const history = coinsMap.get(key);

  if (history && history.length >= BOT_CONFIG.LIMIT_HISTORY - 3) {
    const klinesHistory = history.map((e) => e.kline).concat(kline); //history including the now kline

    history.push({
      kline,
      heiken: !omitHeiken ? toHeikenAshi(klinesHistory) : undefined,
      indicators: {
        band: computeBollingerBand(klinesHistory),//: undefined,//todo
        atr: calculateATR_Wilders(klinesHistory),
        ...computeADX(klinesHistory),
        ma: {
          short: calculateEMA(klinesHistory, 8),
          medium: calculateEMA(klinesHistory, 35),
          long: calculateSMA(klinesHistory, BOT_CONFIG.LIMIT_HISTORY - 2),
        }
      },
    });
  } else if (!omitHeiken) {
    const klinesHistory = history.map((e) => e.kline).concat(kline); //history including the now kline

    history.push({
      kline,
      heiken: toHeikenAshi(klinesHistory),
    });
  } else history.push({ kline });

  if (history.length > BOT_CONFIG.LIMIT_HISTORY * 1.2) {
    coinsMap.set(key, history.slice(-BOT_CONFIG.LIMIT_HISTORY - 10));
  }
}
