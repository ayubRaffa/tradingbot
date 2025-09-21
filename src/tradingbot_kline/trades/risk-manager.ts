import { BOT_CONFIG } from "tradingbot_kline/config"

export let AvailableBalance: (newBalance?: number) => number = (b) => b ?? BOT_CONFIG.INITIAL_BALLANCE


const maxSize = AvailableBalance() * BOT_CONFIG.MAX_SIZE

export function decideEntry(currentPrice: number, priceChange: number) {
  const riskPct = BOT_CONFIG.RISK_PERCENT // qte willing to loss every trade


  const entry = currentPrice * 1.001
  const priceChangePct = priceChange * 100 / currentPrice
  const stop = computeSteppedSL(entry, currentPrice, priceChangePct)
  const risk = entry - stop
  const dollarRisk = AvailableBalance() * riskPct / 100
  const size = Math.min(dollarRisk / risk, maxSize)

  //todo size > liquidity in 0.5% order book  then size = li


  return { active: true, entry, partialTake: true, risk, stop, size, priceChangePct }

}


/**
 * Compute stepped stop loss price based on your break-even + moonshot logic
 *
 * @param entryPrice  Entry price of the trade
 * @param currentPrice  Current market price
 * @param xPercent  Step size in percent (e.g. 2 for 2%)
 * @returns New stop loss price
 */

export function computeSteppedSL(entryPrice: number, currentPrice: number, xPercent: number): number {

  const x = Math.abs(Math.min(xPercent / 100, BOT_CONFIG.MAX_LOST_PER_TRADE));//max lost in a trade

  // Initial SL: entry - x%
  let sl = entryPrice * (1 - x);

  // If price has moved up at least x% → move SL to break-even
  if (currentPrice >= entryPrice * (1 + x)) {
    sl = entryPrice;
  }

  // For every additional 2x% above entry, SL moves up by +x% of entry
  const gainFromEntry = currentPrice - entryPrice;
  const stepSize = entryPrice * 2 * x;
  if (gainFromEntry >= stepSize) {
    const steps = Math.floor(gainFromEntry / stepSize); // how many 4x% blocks passed
    sl = entryPrice * (1 + steps * x);
  }

  return sl
}


// round price to tick size
export function roundPrice(price: number, tickSize: number): number {
  const precision = Math.log10(1 / tickSize)
  const multiplier = 1 / tickSize;
  return Number((Math.floor(price * multiplier) / multiplier).toFixed(precision));
}