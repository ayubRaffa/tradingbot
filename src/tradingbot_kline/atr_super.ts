import { KlineData } from "./types";

function computeADX(candles: KlineData[], period = 14): number | null {
  if (candles.length < period + 1) return null;

  const trs: number[] = [];
  const plusDM: number[] = [];
  const minusDM: number[] = [];

  for (let i = 1; i < candles.length; i++) {
    const curr = candles[i];
    const prev = candles[i - 1];

    const highDiff = curr.high - prev.high;
    const lowDiff = prev.low - curr.low;

    const tr = Math.max(
      curr.high - curr.low,
      Math.abs(curr.high - prev.close),
      Math.abs(curr.low - prev.close)
    );
    trs.push(tr);

    plusDM.push(highDiff > lowDiff && highDiff > 0 ? highDiff : 0);
    minusDM.push(lowDiff > highDiff && lowDiff > 0 ? lowDiff : 0);
  }

  // Wilder's smoothing
  function wilderSmoothing(values: number[], period: number): number[] {
    const smoothed: number[] = [];
    let sum = values.slice(0, period).reduce((a, b) => a + b, 0);
    smoothed[period - 1] = sum;
    for (let i = period; i < values.length; i++) {
      sum = smoothed[i - 1] - smoothed[i - 1] / period + values[i];
      smoothed.push(sum);
    }
    return smoothed;
  }

  const smoothedTR = wilderSmoothing(trs, period);
  const smoothedPlusDM = wilderSmoothing(plusDM, period);
  const smoothedMinusDM = wilderSmoothing(minusDM, period);

  const plusDI = smoothedPlusDM.map((val, i) => (val / smoothedTR[i]) * 100);
  const minusDI = smoothedMinusDM.map((val, i) => (val / smoothedTR[i]) * 100);

  const dx = plusDI.map((val, i) =>
    ((Math.abs(val - minusDI[i])) / (val + minusDI[i])) * 100
  );

  // Smooth DX to get ADX
  const adxArr = wilderSmoothing(dx, period);
  return adxArr[adxArr.length - 1]; // latest ADX
}
