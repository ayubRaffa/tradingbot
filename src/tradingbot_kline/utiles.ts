/**
 * Utility functions for Kline-based trading bot
 */

/**
 * Clears the console
 */
export function clearConsole(): void {
  process.stdout.write('\x1Bc');
}

/**
 * Formats a number with commas
 */
export function formatNumber(num: number): string {
  return num.toLocaleString('en-US');
}

/**
 * Sleeps for the specified milliseconds
 */
export function sleep(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}

/**
 * Calculates percentage change between two numbers
 */
export function calculatePercentageChange(oldVal: number, newVal: number): number {
  return ((newVal - oldVal) / oldVal) * 100;
}

/**
 * Generates a random ID
 */
export function generateId(): string {
  return Math.random().toString(36).substring(2) + Date.now().toString(36);
}

/**
 * Formats timestamp to readable time
 */
export function formatTime(timestamp: number): string {
  return new Date(timestamp).toLocaleTimeString();
}