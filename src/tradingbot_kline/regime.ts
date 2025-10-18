import { traderBoy } from "./alerts/telegram";
import { OHLC } from "./types";


function WickDispersionAndAverageNoise(candles: OHLC[], window: number) {
  const ratios = candles.slice(-window).map(c => {
    const upperWick = c.high - Math.max(c.close, c.open);
    const lowerWick = Math.min(c.close, c.open) - c.low;
    const range = c.high - c.low || 1; // prevent div by 0
    return (upperWick + lowerWick) / range;
  });
  const avg = ratios.reduce((a, b) => a + b, 0) / ratios.length;

  const mean = ratios.reduce((a, b) => a + b, 0) / ratios.length;
  const variance = ratios.reduce((a, b) => a + (b - mean) ** 2, 0) / ratios.length;
  const std = Math.sqrt(variance);


  return { avg, std }
}


function InconsistentVolatility(
  candles: OHLC[],
  window: number,
): number {
  if (candles.length < window + 1) {
    traderBoy().send(`candles.length < window +1: ${candles.length}`);
  };

  const pctChanges: number[] = [];
  for (let i = 1; i < candles.length; i++) {
    const prev = candles[i - 1].close;
    const curr = candles[i].close;
    const change = (curr - prev) / prev;
    pctChanges.push(Math.abs(change));
  }

  const recent = pctChanges.slice(-window);
  const mean = recent.reduce((a, b) => a + b, 0) / recent.length;
  const variance = recent.reduce((a, b) => a + (b - mean) ** 2, 0) / recent.length;
  const std = Math.sqrt(variance);
  const ratio = mean === 0 ? 0 : std / mean;

  // return true if regime is inconsistent
  return ratio;
}

function getColorFlipRate(candles: OHLC[], window: number): number {
  const recent = candles.slice(-window);
  let flips = 0;
  for (let i = 1; i < recent.length; i++) {
    const prevUp = recent[i - 1].close > recent[i - 1].open;
    const currUp = recent[i].close > recent[i].open;
    if (prevUp !== currUp) flips++;
  }
  return flips / (recent.length - 1);
}


export function Market(candles: OHLC[], symbol?: string) {
  const NoisyByWicks = WickDispersionAndAverageNoise(candles, 15)
  // const NoisyByWickDispersion = WickDispersionNoisy(candles, 15)
  const VolatilityInconsistent = InconsistentVolatility(candles, 15)
  const ColorFlipRate = getColorFlipRate(candles, 15)




  // // Normalize each component to 0–1
  // const colorScore = Math.min(ColorFlipRate / 0.4, 1);
  // const bodyScore = 1 - Math.min(NoisyByWicks.avg / 0.72, 1); // small body = noisy
  // const wickScore = Math.min(NoisyByWicks.std / 0.4, 1);
  // const VolatilityScore = 1 - Math.min(VolatilityInconsistent / 1.1, 1); // small body = noisy

  // // Weighted total noise score
  // const totalNoise = (
  //   0.3 * VolatilityScore +
  //   0.25 * wickScore +
  //   0.25 * bodyScore +
  //   0.2 * colorScore
  // );

  // console.log(`  ${symbol}
  // noisyByWicks 0.4: ${NoisyByWicks.avg}
  // NoisyByWickDispersion 0.75: ${NoisyByWicks.std}
  // VolatilityInconsistent 1.1: ${VolatilityInconsistent}
  // ColorFlipRate 0.4: ${ColorFlipRate}
  // `);

  return {
    isHighlyNoisy: NoisyByWicks.avg > 0.7
      || NoisyByWicks.std > 0.4
      || VolatilityInconsistent > 1.1
      || ColorFlipRate > 0.4,
    isNoisy: NoisyByWicks.avg > 0.65
      || NoisyByWicks.std > 0.3
      || VolatilityInconsistent > 1
      || ColorFlipRate > 0.3,
  }
}
