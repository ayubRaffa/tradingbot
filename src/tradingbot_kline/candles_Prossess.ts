import { computeBollingerBand, computeADX, computeSuperTrendState } from "./indicators";
import { indicators, KlineAlert, KlineData } from "./types";

export const CandleKline = new Map<string, { kline: KlineData, indicators?: indicators }[]>()


export const klineAlerts = new Map<string, KlineAlert>();

export function updateHistory(symbol: string, kline: KlineData) {
  if (!CandleKline.has(symbol)) {
    CandleKline.set(symbol, []);
  }

  const history = CandleKline.get(symbol)
  const klinesHistory = history.map(e => e.kline)

  if (klinesHistory && klinesHistory.length > 42) {
    const band = computeBollingerBand(klinesHistory);
    const adx = computeADX(klinesHistory);
    const { atr, trend } = computeSuperTrendState(klinesHistory);
    const bbw = (band.upper - band.lower) / band.sma;
    history.push({
      kline,
      indicators: {
        band,
        atr,
        trend,
        adx,
        bbw,
      }
    })
  } else history.push({ kline })

  if (history.length > 120) {
    CandleKline.set(symbol, history.slice(-60));
  }

}

