import { BOT_CONFIG } from "./config";
import {
  computeBollingerBand,
  computeADX,
  calculateATR_Wilders,
  toHeikenAshi,
} from "./indicators";
import { CoinMapData, KlineAlert, KlineData } from "./types";

export const coinsMap = new Map<string, CoinMapData[]>();

export const klineAlerts = new Map<string, KlineAlert>();

export function updateHistory(
  key: string,
  kline: KlineData,
  omitHeiken?: boolean
) {
  if (!coinsMap.has(key)) {
    coinsMap.set(key, []);
  }

  const history = coinsMap.get(key);

  if (history && history.length >= BOT_CONFIG.LIMIT_HISTORY - 3) {
    const klinesHistory = history.map((e) => e.kline).concat(kline); //history including the now kline

    const band = computeBollingerBand(klinesHistory);
    const { adx, trend } = computeADX(klinesHistory);
    const atr = calculateATR_Wilders(klinesHistory);
    const bbw = (band.upper - band.lower) / band.sma;

    const heiken = !omitHeiken ? toHeikenAshi(klinesHistory) : undefined;

    history.push({
      kline,
      heiken,
      indicators: {
        trend,
        band,
        atr,
        adx,
        bbw,
      },
    });
  } else history.push({ kline });

  if (history.length > BOT_CONFIG.LIMIT_HISTORY * 2) {
    coinsMap.set(key, history.slice(-BOT_CONFIG.LIMIT_HISTORY - 10));
  }
}
