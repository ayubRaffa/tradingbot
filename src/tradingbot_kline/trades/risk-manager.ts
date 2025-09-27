import { instruments } from "tradingbot_kline/api-client"
import { BOT_CONFIG, TRADING_CONF } from "tradingbot_kline/config"
import { RestClientV5 } from "bybit-api";
import logger from "tradingbot_kline/logger";
import { traderBoy } from "tradingbot_kline/alerts/telegram";

const api = process.env.TRADING_MODE === "LIVE"
  ? {
    demoTrading: false,
    key: process.env.BYBIT_LIVE_KEY,
    secret: process.env.BYBIT_LIVE_SECRET
  }
  : {
    demoTrading: true,
    key: process.env.BYBIT_DEMO_KEY,
    secret: process.env.BYBIT_DEMO_SECRET
  }

export const Options = {
  key: api.key,
  secret: api.secret,
  demoTrading: api.demoTrading,
  // enable_time_sync: false,
}



export let AvailableBalance: (newBalance?: number) => number | Promise<number> = async (b) => {
  if (b) return b
  try {
    const res = (await new RestClientV5(Options).getWalletBalance({ accountType: "UNIFIED" }))
    return +res.result.list[0].totalAvailableBalance
  } catch (error) {
    logger.error("🚀 ~ AvailableBalance ~ error:", error)
    process.exit(1)
  }
}


const maxSizeFn = async () => (await AvailableBalance()) * TRADING_CONF.MAX_SIZE

export async function decideEntry(currentPrice: number, priceChange: number) {
  console.log("🚀 ~ decideEntry ~ currentPrice:", currentPrice)
  console.log("🚀 ~ decideEntry ~ priceChange:", priceChange)
  const riskPct = BOT_CONFIG.RISK_PERCENT // qte willing to loss every trade

  const maxSize = await maxSizeFn()
  const minSize = 1.5
  console.log("🚀 ~ decideEntry ~ maxSize:", maxSize)
  const entry = currentPrice + priceChange * 0.1
  console.log("🚀 ~ decideEntry ~ entry:", entry)
  const priceChangePct = priceChange * 100 / currentPrice
  const stop = computeSteppedSL(entry, currentPrice, priceChangePct)
  console.log("🚀 ~ decideEntry ~ stop:", stop)
  const risk = entry - stop
  console.log("🚀 ~ decideEntry ~ risk:", risk)
  const dollarRisk = maxSize * riskPct / 100
  console.log("🚀 ~ decideEntry ~ dollarRisk:", dollarRisk)
  const size = Math.min(dollarRisk / risk, maxSize) * (1 - TRADING_CONF.EXCHANGE_FEE)

  console.log("🚀 ~ decideEntry ~ size:", size)

  console.log("🚀 ~ decideEntry ~ minSize:", minSize)
  if (size < minSize) {
    logger.error('size is smaller than the min size')
    await traderBoy().send(`error: size<minSize`)
    process.exit(1)
  }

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

  let x = (Math.min(Math.abs(xPercent) / 100, TRADING_CONF.MAX_LOST_PER_TRADE));//max lost in a trade

  x = Math.max(x, TRADING_CONF.MIN_LOST)
  console.log("🚀 ~ computeSteppedSL ~ x :", x)

  // Initial SL: entry - x%
  let sl = entryPrice * (1 - x);
  console.log("🚀 ~ computeSteppedSL ~ sl:", sl)

  // If price has moved up at least x% → move SL to break-even
  if (currentPrice >= entryPrice * (1 + x)) {
    sl = entryPrice;
    console.log("🚀 ~ computeSteppedSL ~ sl: 2", sl)
  }

  // For every additional 2x% above entry, SL moves up by +x% of entry
  const gainFromEntry = currentPrice - entryPrice;
  const stepSize = entryPrice * 2 * x;
  console.log("🚀 ~ computeSteppedSL ~ sl:3", sl)
  if (gainFromEntry >= stepSize) {
    const steps = Math.floor(gainFromEntry / stepSize); // how many 4x% blocks passed
    sl = entryPrice * (1 + steps * x);
  }

  return sl
}


// round price to tick size
// export function roundPrice(price: number, tickSize: number): number {
//   const precision = Math.log10(1 / tickSize)
//   const multiplier = 1 / tickSize;
//   return Number((Math.floor(price * multiplier) / multiplier).toFixed(precision));
// }
// floor to step size
function floorToStep(value: number, step: number): number {
  const precision = Math.round(Math.log10(1 / step));
  const multiplier = 1 / step;
  return Number((Math.floor(value * multiplier) / multiplier).toFixed(precision));
}

// clamp between min/max
function clamp(value: number, min: number, max: number): number {
  if (value < min) return min;
  if (value > max) return max;
  return value;
}


function FloorQtyToPrecision(value: number, precision: number): number {
  const factor = Math.pow(10, precision);
  return Math.floor(value * factor) / factor;
}
export function prepareOrder(symbol: string, rawPrice: number, rawQty: number, d?: "sell") {
  console.log("🚀 ~ prepareOrder ~ rawQty:", rawQty)
  console.log("🚀 ~ prepareOrder ~ rawPrice:", rawPrice)

  const instrument = instruments[symbol]

  const { maxOrderQty, minOrderQty, basePrecision, tickSize, minOrderAmt, quotePrecision } = instrument
  console.log("🚀 ~ prepareOrder ~ minOrderQty:", minOrderQty)
  console.log("🚀 ~ prepareOrder ~ tickSize:", tickSize)
  console.log("🚀 ~ prepareOrder ~ quotePrecision:", quotePrecision)
  console.log("🚀 ~ prepareOrder ~ basePrecision:", basePrecision)

  let price = rawPrice

  if (rawPrice) {
    price = floorToStep(price, quotePrecision);
    console.log("🚀 ~ prepareOrder ~ price:", price)
    price = Math.floor(price / tickSize) * tickSize
    console.log("🚀 ~ prepareOrder ~ price:", price)
    // price = FloorQtyToPrecision(price, quotePrecision)
    // console.log("🚀 ~ prepareOrder ~ price: 2", price)
  }

  if (!rawQty) return { price }



  // align qty
  let qty = rawQty
  // qty = d === "sell" ? Math.floor(qty / minOrderQty) * minOrderQty : qty
  console.log("🚀 ~ prepareOrder ~ minOrderAmt:", minOrderAmt)
  console.log("🚀 ~ prepareOrder ~ qty:", qty)
  //todo find a better solution than basePrecision - 1
  qty = floorToStep(qty, basePrecision)
  console.log("🚀 ~ prepareOrder ~ qty:", qty)

  // qty = Math.min(maxOrderQty * rawPrice, qty)


  //todo // enforce notional
  // const notional = price * qty;
  // if (notional < minOrderAmt) {
  //   // bump qty up to minimum notional
  //   qty = floorToStep(minOrderAmt / price, qtyStep);
  // }

  return { price, qty };
}
