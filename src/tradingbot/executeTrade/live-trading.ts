/**
 * Live trading module using Bybit API
 */

import { RestClientV5 } from 'bybit-api';
import { TradeOrder, TradeExecutionResult, AccountBalance, Position } from './types';

let restClient: RestClientV5 | null = null;

/**
 * Initialize live trading client
 */
export function initializeLiveTrading(apiKey: string, apiSecret: string, baseURL: string, testnet: boolean): void {
  restClient = new RestClientV5({
    key: apiKey,
    secret: apiSecret,
    testnet: testnet
  });

  console.log('Live trading client initialized');
}

/**
 * Execute a live trade
 */
export async function executeLiveTrade(order: TradeOrder): Promise<TradeExecutionResult> {
  if (!restClient) {
    throw new Error('Live trading client not initialized');
  }

  try {
    let response: any;

    if (order.type === 'market') {
      // Execute market order
      response = await restClient.submitOrder({
        category: 'spot',
        symbol: order.symbol,
        side: order.action === 'buy' ? 'Buy' : 'Sell',
        orderType: 'Market',
        qty: order.quantity.toString(),
        timeInForce: 'IOC'
      });
    } else {
      // Execute limit order
      if (!order.price) {
        throw new Error('Price is required for limit orders');
      }

      response = await restClient.submitOrder({
        category: 'spot',
        symbol: order.symbol,
        side: order.action === 'buy' ? 'Buy' : 'Sell',
        orderType: 'Limit',
        qty: order.quantity.toString(),
        price: order.price.toString(),
        timeInForce: 'PostOnly'
      });
    }

    if (response.retCode !== 0) {
      return {
        success: false,
        orderId: response.retMsg || 'Unknown',
        filledPrice: 0,
        filledQuantity: 0,
        commission: 0,
        timestamp: Date.now(),
        message: response.retMsg || 'Unknown error'
      };
    }

    //todo In a real implementation, we would check the order status and get fill details
    // This is a simplified version

    return {
      success: true,
      orderId: response.result.orderId,
      filledPrice: parseFloat(response.result.avgPrice || '0'),
      filledQuantity: parseFloat(response.result.execQty || '0'),
      commission: parseFloat(response.result.cumExecFee || '0'),
      timestamp: Date.now()
    };
  } catch (error) {
    console.error('Error executing live trade:', error);
    return {
      success: false,
      orderId: 'ERROR',
      filledPrice: 0,
      filledQuantity: 0,
      commission: 0,
      timestamp: Date.now(),
      message: `Error: ${(error as Error).message}`
    };
  }
}

/**
 * Get live account balance
 */
export async function getLiveAccountBalance(): Promise<AccountBalance> {
  if (!restClient) {
    throw new Error('Live trading client not initialized');
  }

  try {
    // Get wallet balance
    const walletResponse = await restClient.getWalletBalance({
      accountType: 'SPOT'
    });

    if (walletResponse.retCode !== 0) {
      throw new Error(walletResponse.retMsg || 'Failed to get wallet balance');
    }

    // Get positions
    const positionsResponse = await restClient.getPositionInfo({
      category: 'spot'
    });

    if (positionsResponse.retCode !== 0) {
      throw new Error(positionsResponse.retMsg || 'Failed to get positions');
    }

    // Convert API response to our format
    const coin = walletResponse.result.list[0]?.coin[0];
    if (!coin) {
      throw new Error('No balance information found');
    }

    const totalBalance = parseFloat(coin.equity);
    const availableBalance = parseFloat(coin.availableToWithdraw);

    const positions: Position[] = positionsResponse.result.list.map((pos) => ({
      symbol: pos.symbol,
      quantity: parseFloat(pos.size),
      entryPrice: parseFloat(pos.avgPrice),
      currentValue: parseFloat(pos.positionValue),
      unrealizedPnl: parseFloat(pos.unrealisedPnl),
      timestamp: Date.now()
    }));

    return {
      totalBalance,
      availableBalance,
      positions,
      timestamp: Date.now()
    };
  } catch (error) {
    console.error('Error getting live account balance:', error);
    throw error;
  }
}

/**
 * Check if live trading is enabled
 */
export function isLiveTradingEnabled(): boolean {
  return restClient !== null;
}

