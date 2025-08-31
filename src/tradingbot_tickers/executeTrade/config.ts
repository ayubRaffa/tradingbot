/**
 * Configuration for execution module
 */

import { ExecutionConfig } from './types';

// Default configuration
export const DEFAULT_EXECUTION_CONFIG: ExecutionConfig = {
  mode: process.env.TRADING_MODE === 'LIVE' ? 'LIVE' : 'PAPER',
  paperTrading: {
    initialBalance: parseFloat(process.env.PAPER_INITIAL_BALANCE || '100000'),
    commissionRate: parseFloat(process.env.PAPER_COMMISSION_RATE || '0.001'), // 0.1%
    slippageModel: 'percentage',
    slippageValue: parseFloat(process.env.PAPER_SLIPPAGE || '0.001'), // 0.1%
  },
  liveTrading: {
    apiKey: process.env.BYBIT_API_KEY || '',
    apiSecret: process.env.BYBIT_API_SECRET || '',
    baseURL: process.env.BYBIT_BASE_URL || 'https://api.bybit.com',
    testnet: process.env.BYBIT_TESTNET === 'true',
  },
};

/**
 * Load configuration from environment variables
 */
export function loadExecutionConfig(): ExecutionConfig {
  return {
    mode: process.env.TRADING_MODE === 'LIVE' ? 'LIVE' : 'PAPER',
    paperTrading: {
      initialBalance: parseFloat(process.env.PAPER_INITIAL_BALANCE || '100000'),
      commissionRate: parseFloat(process.env.PAPER_COMMISSION_RATE || '0.001'),
      slippageModel: (process.env.PAPER_SLIPPAGE_MODEL as 'fixed' | 'percentage' | 'volume-based') || 'percentage',
      slippageValue: parseFloat(process.env.PAPER_SLIPPAGE_VALUE || '0.001'),
    },
    liveTrading: {
      apiKey: process.env.BYBIT_API_KEY || '',
      apiSecret: process.env.BYBIT_API_SECRET || '',
      baseURL: process.env.BYBIT_BASE_URL || 'https://api.bybit.com',
      testnet: process.env.BYBIT_TESTNET === 'true',
    },
  };
}

/**
 * Validate configuration
 */
export function validateConfig(config: ExecutionConfig): string[] {
  const errors: string[] = [];

  if (config.mode === 'LIVE') {
    if (!config.liveTrading.apiKey) {
      errors.push('BYBIT_API_KEY is required for live trading');
    }
    if (!config.liveTrading.apiSecret) {
      errors.push('BYBIT_API_SECRET is required for live trading');
    }
  }

  if (config.paperTrading.initialBalance <= 0) {
    errors.push('PAPER_INITIAL_BALANCE must be greater than 0');
  }

  if (config.paperTrading.commissionRate < 0) {
    errors.push('PAPER_COMMISSION_RATE cannot be negative');
  }

  if (config.paperTrading.slippageValue < 0) {
    errors.push('PAPER_SLIPPAGE_VALUE cannot be negative');
  }

  return errors;
}