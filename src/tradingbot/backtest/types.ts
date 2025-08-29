/**
 * Type definitions for the backtesting system
 */

export interface TickerData {
  symbol: string;
  lastPrice: number;
  priceChange24h: number;
  volume24h: number;
  turnover24h: number;
}

export interface Kline {
  timestamp: number;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
  turnover: number;
}

export interface BacktestConfig {
  startTime: number;
  endTime: number;
  symbols: string[];
  initialCapital: number;
  positionSizePercent: number;
  commissionRate: number;
  slippage: number;
  volumeSpikeThreshold: number;
  priceConfirmationThreshold: number;
  timeWindowMs: number;
}

export interface Trade {
  id: string;
  symbol: string;
  entryTime: number;
  exitTime: number;
  entryPrice: number;
  exitPrice: number;
  volumeSpike: number;
  priceIncrease: number;
  rsiAtEntry: number | null;
  positionSize: number;
  pnl: number;
  returnPercent: number;
  holdingPeriod: number;
  exitReason: 'target' | 'stop' | 'time' | 'manual';
}

export interface BacktestResult {
  totalTrades: number;
  winningTrades: number;
  losingTrades: number;
  winRate: number;
  totalReturn: number;
  totalReturnPercent: number;
  annualizedReturn: number;
  sharpeRatio: number;
  sortinoRatio: number;
  maxDrawdown: number;
  maxDrawdownPercent: number;
  profitFactor: number;
  averageTradeReturn: number;
  averageWin: number;
  averageLoss: number;
  bestTrade: number;
  worstTrade: number;
  averageHoldingPeriod: number;
  trades: Trade[];
  equityCurve: number[];
  timestamps: number[];
}

export interface PerformanceReport {
  summary: {
    score: number;
    grade: string;
    overallAssessment: string;
  };
  metrics: BacktestResult;
  strengths: string[];
  weaknesses: string[];
  recommendations: string[];
}