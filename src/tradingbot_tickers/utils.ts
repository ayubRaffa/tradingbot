/**
 * Utility functions for formatting, display, and other common tasks
 */

import { TRADING_CONFIG } from "./config";
import { getAccountBalance, getCurrentMode } from "./executeTrade/switch";
import { monitoredSymbols, tradesOrder } from "./main";
import { volumeAlerts } from "./volume-detector";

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
export function generateDisplayContent(): string {
  let content = '\n' + '═'.repeat(70) + '\n';
  content += '🎯 VOLUME-FIRST CRYPTO MOMENTUM MONITOR WITH RSI\n';
  content += '═'.repeat(70) + '\n';
  content += `⏰ ${new Date().toLocaleTimeString()} | ${monitoredSymbols.length} symbols\n`;
  content += `📊 Min Volume: $${formatNumber(TRADING_CONFIG.MINIMUM_VOLUME)}\n`;
  content += `🔔 Volume Spike: ${TRADING_CONFIG.VOLUME_SPIKE_THRESHOLD}x average\n`;
  content += `✅ Price Confirm: ${TRADING_CONFIG.PRICE_CONFIRMATION_THRESHOLD}% increase\n`;
  content += `📈 RSI Overbought: >${TRADING_CONFIG.RSI_OVERBOUGHT} | Oversold: <${TRADING_CONFIG.RSI_OVERSOLD}\n`;
  content += '═'.repeat(70) + '\n';

  // Show active volume alerts
  if (volumeAlerts.size > 0) {
    content += '📢 ACTIVE VOLUME ALERTS:\n';
    let alertCount = 0;

    volumeAlerts.forEach((alert, symbol) => {
      if (alertCount < 5) { // Show max 5 alerts
        const status = alert.confirmed ? '✅ CONFIRMED' : '⏳ PENDING';
        const priceInfo = alert.confirmed ? ` | Price: +${alert.priceIncrease?.toFixed(2)}%` : '';
        content += `${symbol}: ${status} | Vol: ${alert.volumeRatio.toFixed(2)}x${priceInfo}\n`;
        alertCount++;
      }
    });

    content += '\n';
  }

  // Show top symbols by volume
  const topSymbols = [...monitoredSymbols]
    .sort((a, b) => b.volume24h - a.volume24h)
    .slice(0, 5);

  if (topSymbols.length > 0) {
    content += '📈 TOP VOLUME SYMBOLS:\n';
    topSymbols.forEach((coin, index) => {
      content += `${index + 1}. ${coin.symbol.padEnd(10)} - $${formatNumber(coin.volume24h)}\n`;
    });
  }

  return content;
}
// Add a function to display account status
export async function displayAccountStatus(): Promise<void> {
  try {
    const balance = await getAccountBalance();
    const mode = getCurrentMode();

    console.log(`\n=== ACCOUNT STATUS (${mode} MODE) ===`);
    console.log(`Total Balance: $${balance.totalBalance.toFixed(2)}`);
    console.log(`Available Balance: $${balance.availableBalance.toFixed(2)}`);

    if (balance.positions.length > 0) {
      console.log('\nPositions:');
      balance.positions.forEach(position => {
        console.log(`${position.symbol}: ${position.quantity} @ $${position.entryPrice.toFixed(2)}`);
        console.log(`  Current Value: $${position.currentValue.toFixed(2)}`);
        console.log(`  Unrealized P&L: $${position.unrealizedPnl.toFixed(2)}`);
      });
    }

    console.log('======================\n');
  } catch (error) {
    console.error('Error getting account status:', error);
  }
}
export function updateDisplay(): void {
  clearConsole();
  console.log(generateDisplayContent());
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

export function isDuplicateOrder(symbol: string): boolean {
  // Check for same order ID within the time window
  const foundMatch = tradesOrder.find(e => e.symbol === symbol);
  if (!foundMatch || foundMatch.status !== "filled") return false
  if ((Date.now() - foundMatch.timestamp) < TRADING_CONFIG.ORDER_DUPLICATE_WINDOW) return true


  // Optional: Add additional checks here (e.g., same symbol/type/price/amount)
  // Example: Check for similar orders based on content within the time window
  // const duplicate = Object.entries(activeOrders).find(([id, timestamp]) => {
  //   return id !== order.id &&
  //          (Date.now() - timestamp) < ORDER_DUPLICATE_WINDOW &&
  //          // Add your custom similarity logic here
  // });
  // if (duplicate) return true;

  return false;
}
