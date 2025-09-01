// Add to src/types.ts
export interface DetectionResult {
  timestamp: number;
  symbol: string;
  price: number;
  volumeRatio: number;
  priceChange: number;
  confidence: number;
  breakoutType: 'volume' | 'price' | 'combined';
  regime: string;
  volatility: number;
  isTrueBreakout?: boolean;
  futurePriceChange?: number;
}

export interface BacktestDetectionResult {
  totalDetections: number;
  trueBreakouts: number;
  falseBreakouts: number;
  accuracy: number;
  avgConfidence: number;
  avgFutureGain: number;
  avgFutureLoss: number;
  detections: DetectionResult[];
  symbol: string;
  interval: string;
  startTime: number;
  endTime: number;
}