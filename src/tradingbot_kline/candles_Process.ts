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
import { getKey } from "./utiles";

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
    const heiken = !omitHeiken ? toHeikenAshi(klinesHistory) : undefined
    history.push({
      kline,
      heiken,
      indicators: {
        band: computeBollingerBand(klinesHistory),//: undefined,//todo
        atr: calculateATR_Wilders(klinesHistory),
        ...computeADX(klinesHistory),
        ma: {
          heikenMa: calculateSMA(history.map(e => e.heiken).concat(heiken), 8),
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


export function isBtcTrending() {
  const btc = coinsMap.get(getKey("BTCUSDT"))
  if (btc) {
    const { kline: { close }, indicators: { trend, ma } } = btc[btc.length - 1]
    if (trend === "bearish" || ma.medium > ma.short)
      return false
    return true
  }
  return null
};