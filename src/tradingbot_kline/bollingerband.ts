import { traderBoy } from "./alerts/telegram";
import { TRADING_CONFIG } from "./config";
import { checkVolumeSpike, computeNLatestBollingerBand, computeRSI } from "./indicators";
import { BandSignal, BollingerBand, CombinedSignal, KlineData } from "./types";
export const lastBollingerBand = new Map<string, BollingerBand>()

export function getCombinedSignal(candles: KlineData[]): CombinedSignal {
  try {
    const closedCandle = candles[candles.length - 1];
    console.log("🚀 ~ getCombinedSignal ~ closedCandle:", closedCandle.symbol)
    if (closedCandle.close <= closedCandle.open) return


    const lastBand = computeNLatestBollingerBand(candles.slice(0, candles.length - 1));
    const beforeLastLowPrice = candles[candles.length - 2].low;
    if (beforeLastLowPrice >= lastBand.lower/*  * 0.95 */) {
      return
    }

    traderBoy().send(`candle below band : ${closedCandle.symbol}`)


    const band = computeNLatestBollingerBand(candles);
    // Bollinger Band Width
    const bbw = (lastBand.upper - lastBand.lower) / lastBand.sma;
    const wideEnough = bbw > 0.05


    // let bollinger: CombinedSignal["bollinger"] = last.close < band.lower ? "below" : "inside";

    if (closedCandle.close <= band.lower/*  * 1.05 */) return;


    const rsi = computeRSI(candles, 0, TRADING_CONFIG.RSI_PERIOD);
    const LastRsi = computeRSI(candles, 1, TRADING_CONFIG.RSI_PERIOD);
    const volSpike = checkVolumeSpike(candles);
    // if (!band || rsi === null) return null;


    // --- Final Signal Logic ---
    let final: CombinedSignal["finalSignal"] = "none";



    // Example conditions:
    if ((rsi < TRADING_CONFIG.RSI_OVERSOLD || LastRsi < TRADING_CONFIG.RSI_OVERSOLD) && volSpike) {
      final = "buy"; // oversold reversal
    }



    return {
      bollinger: band,
      rsi,
      volumeSpike: volSpike,
      finalSignal: final,
      wideEnough,
    };
  } catch (error) {
    console.log("🚀 ~ getCombinedSignal ~ error:", error)
    return null
  }
}


export function checkBollingerBreak(candles: KlineData[]): BandSignal | null {
  if (candles.length < 21) return null; // need previous candle for re-entry
  const band = computeNLatestBollingerBand(candles);
  if (!band) return null;

  const candle = candles[candles.length - 1];
  const prevCandle = candles[candles.length - 2];

  const { close, high, low } = candle;

  // --- Re-entry detection ---
  if (
    prevCandle.close > band.upper && // was above
    close <= band.upper
  ) {
    return { type: "reentry", strength: "strong", candle, band };
  }
  if (
    prevCandle.close < band.lower && // was below
    close >= band.lower
  ) {
    return { type: "reentry", strength: "strong", candle, band };
  }

  // --- Standard checks ---
  if (close < band.lower) {
    return { type: "below", strength: "strong", candle, band };
  }
  if (close > band.upper) {
    return { type: "above", strength: "strong", candle, band };
  }
  if (low < band.lower) {
    return { type: "below", strength: "weak", candle, band };
  }
  if (high > band.upper) {
    return { type: "above", strength: "weak", candle, band };
  }

  return { type: "inside", strength: "none", candle, band };
}