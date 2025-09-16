/**
 * Paper trading simulation module
 */

import { TradeOrder, TradeExecutionResult, Position, AccountBalance, SlippageModel } from './types';

// In-memory state for paper trading
let paperBalance: number;
let paperPositions: Map<string, Position> = new Map();
let paperTradeHistory: TradeExecutionResult[] = [];

/**
 * Initialize paper trading account
 */
export function initializePaperTrading(initialBalance: number): void {
  paperBalance = initialBalance;
  paperPositions.clear();
  paperTradeHistory = [];
  console.log(`Paper trading initialized with $${initialBalance.toLocaleString()}`);
}

/**
 * Get current account balance and positions
 */
export function getPaperAccountBalance(): AccountBalance {
  let totalValue = paperBalance;
  const positions: Position[] = [];

  // Calculate current value of all positions
  for (const position of paperPositions.values()) {
    // In a real implementation, we would fetch current market prices
    // For simulation, we'll use the entry price
    const currentValue = position.quantity * position.entryPrice;
    const unrealizedPnl = currentValue - (position.quantity * position.entryPrice);

    totalValue += currentValue;

    positions.push({
      ...position,
      currentValue,
      unrealizedPnl,
      timestamp: Date.now()
    });
  }

  return {
    totalBalance: totalValue,
    availableBalance: paperBalance,
    positions,
    timestamp: Date.now()
  };
}

/**
 * Calculate commission for a trade
 */
export function calculateCommission(quantity: number, price: number, commissionRate: number): number {
  return quantity * price * commissionRate;
}

/**
 * Fixed slippage model
 */
export const fixedSlippageModel: SlippageModel = {
  calculateSlippage: (quantity: number, marketPrice: number, action: 'buy' | 'sell'): number => {
    return 0.10; // Fixed $0.10 slippage per share
  }
};

/**
 * Percentage slippage model
 */
export const percentageSlippageModel: SlippageModel = {
  calculateSlippage: (quantity: number, marketPrice: number, action: 'buy' | 'sell'): number => {
    return marketPrice * 0.001; // 0.1% slippage
  }
};

/**
 * Volume-based slippage model
 */
export const volumeBasedSlippageModel: SlippageModel = {
  calculateSlippage: (quantity: number, marketPrice: number, action: 'buy' | 'sell'): number => {
    // More slippage for larger orders relative to typical volume
    // This is a simplified model
    const volumeImpact = Math.min(1, quantity / 1000); // Assuming 1000 is typical volume
    return marketPrice * 0.002 * volumeImpact; // Up to 0.2% slippage
  }
};

/**
 * Get the appropriate slippage model
 */
export function getSlippageModel(modelType: 'fixed' | 'percentage' | 'volume-based'): SlippageModel {
  switch (modelType) {
    case 'fixed':
      return fixedSlippageModel;
    case 'percentage':
      return percentageSlippageModel;
    case 'volume-based':
      return volumeBasedSlippageModel;
    default:
      return percentageSlippageModel;
  }
}

/**
 * Execute a paper trade
 */
export async function executePaperTrade(
  order: TradeOrder,
  commissionRate: number,
  slippageModel: SlippageModel
): Promise<TradeExecutionResult> {
  try {
    // Get current market price (in a real implementation, this would be from an API)
    // For simulation, we'll use a mock function
    const marketPrice = await getCurrentMarketPrice(order.symbol);

    // Calculate slippage
    const slippage = slippageModel.calculateSlippage(order.quantity, marketPrice, order.action);

    // Calculate fill price
    let fillPrice = marketPrice;
    if (order.type === 'market') {
      fillPrice = order.action === 'buy'
        ? marketPrice + slippage
        : marketPrice - slippage;
    } else if (order.type === 'limit' && order.price) {
      // For limit orders, check if the price is better than the limit
      if (order.action === 'buy' && order.price >= marketPrice) {
        fillPrice = Math.min(order.price, marketPrice + slippage);
      } else if (order.action === 'sell' && order.price <= marketPrice) {
        fillPrice = Math.max(order.price, marketPrice - slippage);
      } else {
        // Limit order wouldn't execute
        return {
          success: false,
          orderId: generateOrderId(),
          filledPrice: 0,
          filledQuantity: 0,
          commission: 0,
          timestamp: Date.now(),
          message: 'Limit order not filled'
        };
      }
    }

    // Calculate commission
    const commission = calculateCommission(order.quantity, fillPrice, commissionRate);

    // Calculate total cost/credit
    const tradeValue = order.quantity * fillPrice;
    const netCost = order.action === 'buy' ? tradeValue + commission : tradeValue - commission;

    // Check if we have sufficient balance
    if (order.action === 'buy' && netCost > paperBalance) {
      return {
        success: false,
        orderId: generateOrderId(),
        filledPrice: 0,
        filledQuantity: 0,
        commission: 0,
        timestamp: Date.now(),
        message: 'Insufficient balance'
      };
    }

    // Update balance and positions
    if (order.action === 'buy') {
      paperBalance -= netCost;

      // Update position
      const existingPosition = paperPositions.get(order.symbol);
      if (existingPosition) {
        const newQuantity = existingPosition.quantity + order.quantity;
        const newEntryPrice = ((existingPosition.quantity * existingPosition.entryPrice) +
          (order.quantity * fillPrice)) / newQuantity;

        paperPositions.set(order.symbol, {
          symbol: order.symbol,
          quantity: newQuantity,
          entryPrice: newEntryPrice,
          currentValue: newQuantity * fillPrice,
          unrealizedPnl: 0,
          timestamp: Date.now()
        });
      } else {
        paperPositions.set(order.symbol, {
          symbol: order.symbol,
          quantity: order.quantity,
          entryPrice: fillPrice,
          currentValue: order.quantity * fillPrice,
          unrealizedPnl: 0,
          timestamp: Date.now()
        });
      }
    } else {
      // Sell action
      const existingPosition = paperPositions.get(order.symbol);
      if (!existingPosition || existingPosition.quantity < order.quantity) {
        return {
          success: false,
          orderId: generateOrderId(),
          filledPrice: 0,
          filledQuantity: 0,
          commission: 0,
          timestamp: Date.now(),
          message: 'Insufficient position'
        };
      }

      paperBalance += netCost;

      // Update position
      if (existingPosition.quantity === order.quantity) {
        paperPositions.delete(order.symbol);
      } else {
        paperPositions.set(order.symbol, {
          ...existingPosition,
          quantity: existingPosition.quantity - order.quantity,
          currentValue: (existingPosition.quantity - order.quantity) * fillPrice,
          timestamp: Date.now()
        });
      }
    }

    // Record trade
    const result: TradeExecutionResult = {
      success: true,
      orderId: generateOrderId(),
      filledPrice: fillPrice,
      filledQuantity: order.quantity,
      commission: commission,
      timestamp: Date.now()
    };

    paperTradeHistory.push(result);

    return result;
  } catch (error) {
    console.error('Error executing paper trade:', error);
    return {
      success: false,
      orderId: generateOrderId(),
      filledPrice: 0,
      filledQuantity: 0,
      commission: 0,
      timestamp: Date.now(),
      message: `Error: ${(error as Error).message}`
    };
  }
}

/**
 * Get current market price (mock implementation)
 */
async function getCurrentMarketPrice(symbol: string): Promise<number> {
  // In a real implementation, this would fetch from an API
  // For simulation, we'll return a random price around $100
  return 100 + (Math.random() * 20 - 10); // $90-$110
}

/**
 * Generate a unique order ID
 */
function generateOrderId(): string {
  return `PAPER-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
}

/**
 * Get paper trade history
 */
export function getPaperTradeHistory(): TradeExecutionResult[] {
  return [...paperTradeHistory];
}

/**
 * Reset paper trading account
 */
export function resetPaperAccount(initialBalance: number): void {
  initializePaperTrading(initialBalance);
}