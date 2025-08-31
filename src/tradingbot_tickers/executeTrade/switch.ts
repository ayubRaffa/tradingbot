/**
 * Switching logic between paper and live trading
 */

import { TradeOrder, TradeExecutionResult, AccountBalance, ExecutionConfig } from './types';
import { initializePaperTrading, executePaperTrade, getPaperAccountBalance, getSlippageModel } from './paper-trading';
import { initializeLiveTrading, executeLiveTrade, getLiveAccountBalance, isLiveTradingEnabled } from './live-trading';

let currentConfig: ExecutionConfig;

/**
 * Initialize execution module
 */
export function initializeExecution(config: ExecutionConfig): void {
  currentConfig = config;

  if (config.mode === 'PAPER') {
    initializePaperTrading(config.paperTrading.initialBalance);
    console.log('Paper trading mode enabled');
  } else {
    initializeLiveTrading(
      config.liveTrading.apiKey,
      config.liveTrading.apiSecret,
      config.liveTrading.baseURL,
      config.liveTrading.testnet
    );
    console.log('Live trading mode enabled');
  }
}

/**
 * Execute a trade based on current mode
 */
export async function executeTrade(order: TradeOrder): Promise<TradeExecutionResult> {
  if (currentConfig.mode === 'PAPER') {
    const slippageModel = getSlippageModel(currentConfig.paperTrading.slippageModel);
    return executePaperTrade(order, currentConfig.paperTrading.commissionRate, slippageModel);
  } else {
    return executeLiveTrade(order);
  }
}

/**
 * Get account balance based on current mode
 */
export async function getAccountBalance(): Promise<AccountBalance> {
  if (currentConfig.mode === 'PAPER') {
    return getPaperAccountBalance();
  } else {
    return getLiveAccountBalance();
  }
}

/**
 * Get current trading mode
 */
export function getCurrentMode(): 'PAPER' | 'LIVE' {
  return currentConfig.mode;
}

/**
 * Switch trading mode
 */
export function switchMode(newMode: 'PAPER' | 'LIVE', config?: ExecutionConfig): void {
  if (config) {
    currentConfig = config;
  }

  if (newMode === 'PAPER') {
    initializePaperTrading(currentConfig.paperTrading.initialBalance);
    console.log('Switched to paper trading mode');
  } else {
    if (!currentConfig.liveTrading.apiKey || !currentConfig.liveTrading.apiSecret) {
      throw new Error('API key and secret are required for live trading');
    }

    initializeLiveTrading(
      currentConfig.liveTrading.apiKey,
      currentConfig.liveTrading.apiSecret,
      currentConfig.liveTrading.baseURL,
      currentConfig.liveTrading.testnet
    );
    console.log('Switched to live trading mode');
  }

  currentConfig.mode = newMode;
}

/**
 * Check if live trading is available
 */
export function isLiveTradingAvailable(): boolean {
  return isLiveTradingEnabled();
}

/**
 * Get current configuration
 */
export function getCurrentConfig(): ExecutionConfig {
  return { ...currentConfig };
}