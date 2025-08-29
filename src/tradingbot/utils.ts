/**
 * Utility functions for formatting, display, and other common tasks
 */

/**
 * Formats a number as currency with appropriate precision
 * @param amount Number to format
 * @returns Formatted currency string
 */
export function formatCurrency(amount: number): string {
  if (amount >= 1) {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    }).format(amount);
  } else {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
      minimumFractionDigits: 2,
      maximumFractionDigits: 6
    }).format(amount);
  }
}

/**
 * Formats a percentage value with sign
 * @param value Percentage value to format
 * @returns Formatted percentage string
 */
export function formatPercent(value: number): string {
  return `${value > 0 ? '+' : ''}${value.toFixed(2)}%`;
}

/**
 * Formats a large number with K/M suffixes for readability
 * @param num Number to format
 * @returns Formatted number string
 */
export function formatNumber(num: number): string {
  if (num >= 1000000) {
    return (num / 1000000).toFixed(2) + 'M';
  }
  if (num >= 1000) {
    return (num / 1000).toFixed(1) + 'K';
  }
  return num.toFixed(0);
}

/**
 * Pauses execution for a specified time
 * @param ms Time to sleep in milliseconds
 * @returns Promise that resolves after the specified time
 */
export function sleep(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}

/**
 * Clears the console for a cleaner display
 */
export function clearConsole(): void {
  process.stdout.write('\x1Bc');
}

/**
 * Gets a color code based on price change value
 * @param change Price change value
 * @returns ANSI color code string
 */
export function getColorForChange(change: number): string {
  return change > 0 ? '\x1b[32m' : change < 0 ? '\x1b[31m' : '\x1b[37m';
}

/**
 * Gets a colored string for console output based on price change
 * @param change Price change value
 * @param text Text to color
 * @returns Colored string
 */
export function getColoredChange(change: number, text: string): string {
  const color = getColorForChange(change);
  const reset = '\x1b[0m';
  return `${color}${text}${reset}`;
}