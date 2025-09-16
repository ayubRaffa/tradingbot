// Create src/circuit-breaker.ts
import { TRADING_CONFIG } from './config';
import logger from './logger';

interface CircuitBreakerState {
  dailyLoss: number;
  dailyTrades: number;
  consecutiveLosses: number;
  lastTradeTime: number;
  enabled: boolean;
}

const circuitState: CircuitBreakerState = {
  dailyLoss: 0,
  dailyTrades: 0,
  consecutiveLosses: 0,
  lastTradeTime: 0,
  enabled: true
};

/**
 * Checks if trading should be halted based on performance
 */
export function checkCircuitBreaker(): boolean {
  if (!circuitState.enabled) return false;

  const now = Date.now();
  const isNewDay = !isSameDay(now, circuitState.lastTradeTime);

  // Reset daily metrics if it's a new day
  if (isNewDay) {
    circuitState.dailyLoss = 0;
    circuitState.dailyTrades = 0;
  }

  // Check circuit breaker conditions
  const maxDailyLoss = TRADING_CONFIG.PORTFOLIO_SIZE * 0.05; // 5% maximum daily loss
  const maxConsecutiveLosses = 15;
  const maxDailyTrades = 20;

  if (circuitState.dailyLoss >= maxDailyLoss) {
    logger.warn('Circuit breaker triggered: Daily loss limit exceeded', {
      dailyLoss: circuitState.dailyLoss,
      maxDailyLoss
    });
    return true;
  }

  if (circuitState.consecutiveLosses >= maxConsecutiveLosses) {
    logger.warn('Circuit breaker triggered: Consecutive loss limit exceeded', {
      consecutiveLosses: circuitState.consecutiveLosses,
      maxConsecutiveLosses
    });
    return true;
  }

  if (circuitState.dailyTrades >= maxDailyTrades) {
    logger.warn('Circuit breaker triggered: Daily trade limit exceeded', {
      dailyTrades: circuitState.dailyTrades,
      maxDailyTrades
    });
    return true;
  }

  return false;
}

/**
 * Updates circuit breaker state after a trade
 */
export function updateCircuitBreaker(profitLoss: number): void {
  circuitState.dailyTrades++;
  circuitState.lastTradeTime = Date.now();

  if (profitLoss < 0) {
    circuitState.dailyLoss += Math.abs(profitLoss);
    circuitState.consecutiveLosses++;
  } else {
    circuitState.consecutiveLosses = 0;
  }

  logger.debug('Circuit breaker state updated', { ...circuitState });
}

/**
 * Resets the circuit breaker
 */
export function resetCircuitBreaker(): void {
  circuitState.dailyLoss = 0;
  circuitState.dailyTrades = 0;
  circuitState.consecutiveLosses = 0;
  circuitState.enabled = true;

  logger.info('Circuit breaker reset');
}

/**
 * Enables or disables the circuit breaker
 */
export function setCircuitBreakerState(enabled: boolean): void {
  circuitState.enabled = enabled;
  logger.info(`Circuit breaker ${enabled ? 'enabled' : 'disabled'}`);
}

/**
 * Checks if two timestamps are on the same day
 */
function isSameDay(timestamp1: number, timestamp2: number): boolean {
  if (timestamp2 === 0) return false;

  const date1 = new Date(timestamp1);
  const date2 = new Date(timestamp2);

  return date1.getFullYear() === date2.getFullYear() &&
    date1.getMonth() === date2.getMonth() &&
    date1.getDate() === date2.getDate();
}