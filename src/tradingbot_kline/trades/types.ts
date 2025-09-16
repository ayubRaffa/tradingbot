/**
 * Type definitions for execution module
 */

export interface TradeOrder {
  status?: "filled" | "failed"
  symbol: string;
  action: 'buy' | 'sell';
  quantity: number;
  type: 'market' | 'limit';
  price?: number; // For limit orders
  timestamp: number;
}

export interface TradeExecutionResult {
  success: boolean;
  orderId: string;
  filledPrice: number;
  filledQuantity: number;
  commission: number;
  timestamp: number;
  message?: string;
}

export interface Position {
  symbol: string;
  quantity: number;
  entryPrice: number;
  currentValue: number;
  unrealizedPnl: number;
  timestamp: number;
}

export interface AccountBalance {
  totalBalance: number;
  availableBalance: number;
  positions: Position[];
  timestamp: number;
}

export interface ExecutionConfig {
  mode: 'PAPER' | 'LIVE';
  paperTrading: {
    initialBalance: number;
    commissionRate: number;
    slippageModel: 'fixed' | 'percentage' | 'volume-based';
    slippageValue: number;
  };
  liveTrading: {
    apiKey: string;
    apiSecret: string;
    baseURL: string;
    testnet: boolean;
  };
}

export interface SlippageModel {
  calculateSlippage: (quantity: number, marketPrice: number, action: 'buy' | 'sell') => number;
}