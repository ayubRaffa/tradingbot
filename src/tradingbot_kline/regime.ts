import { traderBoy } from "./alerts/telegram";
import { OHLC } from "./types";


export function analyzeMASmooth(ma: number[], smoothFactor = 1) {
  // --- Helper: moving average smoother to reduce noise ---
  function smooth(data, k) {
    if (k <= 1) return data.slice();
    const smoothed = [];
    for (let i = 0; i < data.length; i++) {
      const start = Math.max(0, i - k + 1);
      const segment = data.slice(start, i + 1);
      smoothed.push(segment.reduce((a, b) => a + b, 0) / segment.length);
    }
    return smoothed;
  }

  // Apply mild smoothing to suppress noise spikes
  const cleanMA = smooth(ma, smoothFactor);
  const n = cleanMA.length;
  if (n < 4)
    return {
      straightness: 0,
      turns: 0,
      avgSegment: 0,
      avgCurv: 0,
      bendScore: 0,
      normCurv: 0,
      direction: 0,
      cyclePeriod: null,
      smoothness: 0,
      shape: 'undefined'
    };

  // ----------------------------------------------------
  // 1. Straightness
  // ----------------------------------------------------
  const slope = (cleanMA[n - 1] - cleanMA[0]) / (n - 1);
  let devSum = 0;
  for (let i = 0; i < n; i++) {
    const expected = cleanMA[0] + slope * i;
    devSum += Math.abs(cleanMA[i] - expected);
  }
  const totalMove = Math.abs(cleanMA[n - 1] - cleanMA[0]) || 1;
  const straightness = devSum / totalMove;

  // ----------------------------------------------------
  // 2. Slopes & Turns (direction reversals)
  // ----------------------------------------------------
  const slopes = [];
  for (let i = 1; i < n; i++) slopes.push(cleanMA[i] - cleanMA[i - 1]);

  // Suppress micro-turns caused by tiny noise
  const minSlope = 0.000001 + 0.05 * Math.abs(slope);
  const filteredSlopes = slopes.map(s => (Math.abs(s) < minSlope ? 0 : s));

  let turns = 0;
  for (let i = 1; i < filteredSlopes.length; i++)
    if (filteredSlopes[i] * filteredSlopes[i - 1] < 0) turns++;

  const avgSegment = n / (turns + 1);

  // ----------------------------------------------------
  // 3. Curvature
  // ----------------------------------------------------
  const curv = [];
  for (let i = 2; i < n; i++)
    curv.push(cleanMA[i] - 2 * cleanMA[i - 1] + cleanMA[i - 2]);
  const avgCurv =
    curv.reduce((a, b) => a + Math.abs(b), 0) / (curv.length || 1);

  // ----------------------------------------------------
  // 4. Normalize by volatility
  // ----------------------------------------------------
  const mean = cleanMA.reduce((a, b) => a + b, 0) / n;
  const std = Math.sqrt(
    cleanMA.reduce((a, b) => a + (b - mean) ** 2, 0) / n
  );
  const normCurv = avgCurv / (std || 1);

  // ----------------------------------------------------
  // 5. Bend score (compact "noisiness" metric)
  // ----------------------------------------------------
  const bendScore = (turns / avgSegment) * avgCurv;

  // ----------------------------------------------------
  // 6. Direction
  // ----------------------------------------------------
  const direction = Math.sign(cleanMA[n - 1] - cleanMA[0]);

  // ----------------------------------------------------
  // 7. Cycle period (approximate oscillation size)
  // ----------------------------------------------------
  const cyclePeriod = turns >= 2 ? n / (turns / 2) : null;

  // ----------------------------------------------------
  // 8. Smoothness
  // ----------------------------------------------------
  const smoothness = 1 / (1 + bendScore);

  // ----------------------------------------------------
  // 9. Shape classification with adaptive thresholds
  // ----------------------------------------------------
  let shape = 'straight';
  const adaptiveThreshold = 0.2 + 0.1 * std; // dynamic threshold for EMA noise
  if (turns === 1) shape = 'curve';
  else if (turns >= 2 && bendScore < adaptiveThreshold) shape = 'wave';
  else if (bendScore >= adaptiveThreshold) shape = 'zigzag';
  if (straightness > 2 && turns === 0) shape = 'irregular';

  // ----------------------------------------------------
  // 10. Return all metrics
  // ----------------------------------------------------
  return {
    straightness, // how linear
    turns,        // direction changes
    avgSegment,   // average distance between turns
    avgCurv,      // mean curvature
    bendScore,    // overall choppiness
    normCurv,     // curvature normalized by volatility
    direction,    // trend direction
    cyclePeriod,  // estimated wave period
    smoothness,   // inverse of bendScore
    shape         // qualitative label
  };
}
function WickDispersionAndAverageNoise(candles: OHLC[], window: number) {
  const ratios = candles.slice(-window).map(c => {
    const upperWick = c.high - Math.max(c.close, c.open);
    const lowerWick = Math.min(c.close, c.open) - c.low;
    const range = c.high - c.low || 1; // prevent div by 0
    return (upperWick + lowerWick) / range;
  });

  const mean = ratios.reduce((a, b) => a + b, 0) / ratios.length;
  const variance = ratios.reduce((a, b) => a + (b - mean) ** 2, 0) / ratios.length;
  const std = Math.sqrt(variance);


  return { avg: mean, std }
}

function lowerWickNoise(candles: OHLC[], window: number) {
  const sliced = candles.slice(-window);

  if (sliced.length === 0) return { avg: 0, std: 0 };

  const lowerWickRatios = sliced.map(c => {
    const lowerWick = Math.min(c.open, c.close) - c.low;
    const range = Math.max(c.high - c.low, 1e-8); // Prevent division by zero
    return lowerWick / range;
  });

  const n = lowerWickRatios.length;
  const mean = lowerWickRatios.reduce((sum, val) => sum + val, 0) / n;

  const variance = lowerWickRatios.reduce((sum, val) => sum + (val - mean) ** 2, 0) / (n > 1 ? n - 1 : 1);
  const std = Math.sqrt(variance);

  return { avg: mean, std };
}


function wickNoiseByColor(candles: OHLC[], window: number) {
  const sliced = candles.slice(-window);

  const greenRatios: number[] = [];
  const redRatios: number[] = [];

  for (const c of sliced) {
    const isGreen = c.close >= c.open;
    const range = Math.max(c.high - c.low, 1e-8); // prevent div by 0

    const lowerWick = Math.min(c.open, c.close) - c.low;
    if (isGreen) {
      greenRatios.push(lowerWick / range);
    } else {
      // const upperWick = c.high - Math.max(c.open, c.close);
      redRatios.push(lowerWick / range);
    }
  }

  function stats(values: number[]) {
    const n = values.length;
    if (n === 0) return { avg: 0, std: 0 };
    const mean = values.reduce((sum, v) => sum + v, 0) / n;
    const variance = values.reduce((sum, v) => sum + (v - mean) ** 2, 0) / (n > 1 ? n - 1 : 1);
    return { avg: mean, std: Math.sqrt(variance) };
  }

  return {
    green: stats(greenRatios),
    red: stats(redRatios)
  };
}

function InconsistentVolatility(
  candles: OHLC[],
  window: number,
): number {
  if (candles.length < window + 1) {
    console.log("🚀 ~ InconsistentVolatility ~ candles:", candles)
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
function ZeroTradesAvg(candles: OHLC[], window: number): number {
  const recent = candles.slice(-window);
  const close0s = recent.filter(e => e.close === 0)

  return close0s.length / recent.length;
}


export function Market(candles: OHLC[]) {
  // const NoisyByWicks = lowerWickNoise(candles, 15)
  const NoisyByWicks = wickNoiseByColor(candles, 12)
  const VolatilityInconsistent = InconsistentVolatility(candles, 12)
  const ColorFlipRate = getColorFlipRate(candles, 24)
  const ZerosRate = ZeroTradesAvg(candles, 12)


  if (NoisyByWicks.green.avg === 0 || NoisyByWicks.green.std === 0) return { isHighlyNoisy: true, isNoisy: true, isWickNoisy: true }

  return {
    isHighlyNoisy: NoisyByWicks.green.avg > 0.5
      || NoisyByWicks.green.std > 0.4
      || VolatilityInconsistent > 1.2
      || ColorFlipRate > 0.35
      || ZerosRate > 0.4,
    isNoisy: NoisyByWicks.green.avg > 0.35
      // || NoisyByWicks.red.avg > 0.2
      || NoisyByWicks.green.std > 0.2
      || VolatilityInconsistent > 1
      || ColorFlipRate > 0.2
      || ZerosRate > 0.3,
    // wickNoise: NoisyByWicks.green.avg + NoisyByWicks.red.avg,
    noises: `
    avg : ${NoisyByWicks.green.avg}
    std: ${NoisyByWicks.green.std}
    red avg : ${NoisyByWicks.red.avg}
    red std: ${NoisyByWicks.red.std}
    VolatilityInconsistent: ${VolatilityInconsistent}
    ColorFlipRate: ${ColorFlipRate}
    ZerosRate: ${ZerosRate}
    
    `
  }
}
