import { RestClientV5, WebsocketClient } from "bybit-api";
import { BOT_CONFIG } from "tradingbot_kline/config";
import logger from "tradingbot_kline/logger";
import { executionTopic, orderTopic, tickersTopic, walletTopic } from "./types";
import { KlineData } from "tradingbot_kline/types";
import { subscribeToTickers, tickSizes } from "tradingbot_kline/api-client";



interface values {
  qty?: number,
  entryPrice?: number,
  usdtValue?: number,
  orderId?: string,
  execFee?: number,
  triggerPrice?: number,
  orderStatus?: orderTopic["data"][number]["orderStatus"]
  ts?: number,
  entryPosition?: {
    ts: number,
    size: number,
    LastSL: number,
    entry: number,
    xPercent: number
  }
}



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

const Options = {
  key: api.key,
  secret: api.secret,
  demoTrading: api.demoTrading,
  // enable_time_sync: false,
}

// export function handleTickers(data: any) {
//   const tickerData = Array.isArray(data.data) ? data.data[0] : data.data;
//   if (!tickerData || !tickerData.symbol) return;
//   symbolsPrices.set(tickerData.symbol, Number(tickerData.lastPrice))
// }

let AvailableBalance: number = BOT_CONFIG.INITIAL_BALLANCE
let investedSymbols = new Map<string, values>()


const updateInvestedS = (key: string, values: values) => {
  if (!investedSymbols.has(key)) investedSymbols.set(key, {})
  const d = investedSymbols.get(key)
  Object.keys(values).forEach(v => {
    d[v] = values[v]
  })
}


export function handleTickers(res: tickersTopic) {
  const tickerData = Array.isArray(res.data) ? res.data[0] : res.data;
  if (!tickerData || !tickerData.symbol) return;

  if (!investedSymbols.has(tickerData.symbol)) {
    logger.error("symbol not stored")
  }

  const { symbol, lastPrice } = tickerData

  const { orderId, entryPosition, qty, entryPrice } = investedSymbols.get(tickerData.symbol)

  //take profit
  if (+lastPrice > entryPrice * (1 + BOT_CONFIG.ON_TAKE_PROFIT)) {
    exitAll({
      symbol,
      qty,
    })
    return
  }
  if (entryPosition?.ts > Date.now() + (1000 * 60 * 60)) {// passed 1h after entry
    //todo
    exitAll({
      symbol,
      qty,
    })
    return
  }


  // update sl if stop lost change
  const nextSL = computeSteppedSL(entryPrice, +lastPrice, entryPosition.xPercent)
  if (nextSL > entryPosition.LastSL) {
    amendOrder({
      symbol,
      orderId,
      nextSL
    })
    updateInvestedS(symbol, {
      entryPosition: {
        ...entryPosition,
        LastSL: nextSL,

      }
    })
  }

}

const wsClient = new WebsocketClient(Options)


wsClient.subscribe(["order", "execution", "outboundAccountInfo", "executionReport", "position", "wallet"], "v5Private")

wsClient.on("update", (res: any) => {
  if (res.topic.includes("tickers")) {
    handleTickers(res)
  }
  if (res.topic === "wallet") {

    //todo AvailableBalance = +(res as walletTopic).data[0].totalAvailableBalance
  }
  //todo update investedSymbols
  if (res.topic === "execution") {
    const { symbol, execFee, execId, execQty, execTime, orderId, execValue, execPrice, side } = (res as executionTopic).data[0]
    console.log("🚀 ~ res:", res)
    if (side === "Buy") {
      updateInvestedS(symbol, {
        orderId,
        usdtValue: +execValue,
        entryPrice: +execPrice,
        qty: +execQty,
        execFee: +execFee
      })
    }

  }
  if (res.topic === "order") {
    const { orderId, symbol, side, triggerPrice, orderStatus, cumExecQty } = (res as orderTopic).data[0]
    if (side === "Buy") {
      updateInvestedS(symbol, {
        orderId,
        triggerPrice: +triggerPrice,
        orderStatus
      })
      if (orderStatus === "Triggered") {
        placeStopLoss({
          symbol,
          quantity: +cumExecQty,
          triggerPrice: investedSymbols.get(symbol).entryPosition.LastSL
        })
      }
    } else {
      if (orderStatus === "Filled") {
        //todo store data (optional)
        investedSymbols.set(symbol, {})
        wsClient.unsubscribe(`tickers.${symbol}`)
      }
    }
  }
  // if (data.topic === "order") {
  //   console.log('order update', data)
  // }
  // if (data.topic === "execution") {
  //   console.log('execution update', data)
  // }
})



async function placeOrder(params: { symbol: string, closePrice: number, priceChange: number }) {
  const { active, entry, partialTake, risk, size, stop, priceChangePct } = decideEntry(params.closePrice, params.priceChange)
  const roundedSize = roundPrice(size, tickSizes[params.symbol])
  console.log("🚀 ~ placeOrder ~ tickSizes[params.symbol]:", tickSizes[params.symbol])
  console.log("🚀 ~ placeOrder ~ roundedSize:", roundedSize)
  const roundedEntry = roundPrice(entry, tickSizes[params.symbol])
  console.log("🚀 ~ placeOrder ~ roundedEntry:", roundedEntry)
  updateInvestedS(params.symbol, {
    entryPosition: {
      entry: roundedEntry,
      LastSL: stop,
      size: roundedSize,
      xPercent: priceChangePct,
      ts: Date.now()
    }
  })
  try {
    const client = new RestClientV5(Options)

    const order = await client.submitOrder({
      category: "spot",
      orderType: 'Market',
      // price: entry.toString(),
      symbol: params.symbol,
      side: "Buy",
      qty: roundedSize.toString(),
      triggerDirection: 1,
      timeInForce: "GTC",
      orderFilter: "StopOrder",
      triggerPrice: roundedEntry.toString()
    })
    console.log("🚀 ~ placeOrder ~ order:", order)

    // return order.result.orderId
  } catch (error) {
    console.log("🚀 ~ placeOrder ~ error:", error)
    return null
  }
}

async function placeStopLoss(params: { symbol: string, quantity: number, triggerPrice: number }) {
  const roundedQuantity = roundPrice(params.quantity, tickSizes[params.symbol])
  const roundedTP = roundPrice(params.triggerPrice, tickSizes[params.symbol])
  const order = await new RestClientV5(Options).submitOrder({
    category: "spot",
    symbol: params.symbol,
    orderType: 'Market',
    side: "Sell",
    qty: roundedQuantity.toString(),
    triggerPrice: roundedTP.toString(),
    triggerDirection: 2,
    timeInForce: "GTC"
  })
  console.log("🚀 ~ placeOrder ~ order:", order)
  return order.result.orderId
}
async function amendOrder(params: { symbol: string, orderId: string, nextSL: number }) {
  const roundedSL = roundPrice(params.nextSL, tickSizes[params.symbol])
  try {
    const order = await new RestClientV5(Options).amendOrder({
      category: "spot",
      symbol: params.symbol,
      orderId: params.orderId,
      triggerPrice: roundedSL.toString(),
    })
    console.log("🚀 ~ placeOrder ~ order:", order.result)
    return order.result.orderId
  } catch (error) {
    logger.error(error)
  }
}

async function exitAll(params: { symbol: string, qty: number }) {
  logger.warn("kill-switch exit, selling all")
  try {
    const order = await new RestClientV5(Options).submitOrder({
      category: "spot",
      symbol: params.symbol,
      side: "Sell",
      orderType: "Market",
      qty: params.qty.toString(),
    })
    console.log("🚀 ~ exitAll ~ order:", order.result)
    return order.result.orderId

  } catch (error) {
    console.log("🚀 ~ exitAll ~ error:", error)
    return null
  }
}

function decideEntry(currentPrice: number, priceChange: number) {
  console.log("🚀 ~ decideEntry ~ priceChange:", priceChange)
  console.log("🚀 ~ decideEntry ~ currentPrice:", currentPrice)
  const riskPct = BOT_CONFIG.RISK_PERCENT // qte willing to loss every trade


  const entry = currentPrice * 1.001
  console.log("🚀 ~ decideEntry ~ entry:", entry)
  const priceChangePct = priceChange * 100 / currentPrice
  console.log("🚀 ~ decideEntry ~ priceChangePct:", priceChangePct)
  const stop = computeSteppedSL(entry, currentPrice, priceChangePct)
  console.log("🚀 ~ decideEntry ~ stop:", stop)
  const risk = entry - stop
  console.log("🚀 ~ decideEntry ~ risk:", risk)
  const dollarRisk = AvailableBalance * riskPct / 100
  console.log("🚀 ~ decideEntry ~ dollarRisk:", dollarRisk)
  const size = Math.min(dollarRisk / risk, AvailableBalance)
  console.log("🚀 ~ decideEntry ~ size:", size)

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

function computeSteppedSL(entryPrice: number, currentPrice: number, xPercent: number): number {

  const x = Math.abs(Math.min(xPercent / 100, BOT_CONFIG.MAX_LOST_PER_TRADE));//max lost in a trade
  console.log("🚀 ~ computeSteppedSL ~ x:", x)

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

// /** Buffer of public trades (we keep a short rolling buffer used during confirmation) */
// let recentTrades: { side: "Buy" | "Sell"; sizeBase: number; price: number; ts: number }[] = [];

// /** push trade into rolling buffer and drop old items beyond a certain ms window */
// function storeRecentTrade(side: "Buy" | "Sell", sizeBase: number, price: number, ts: number) {
//   recentTrades.push({ side, sizeBase, price, ts });
//   // keep only last 10s to be safe; other functions will filter shorter windows
//   const cutoff = Date.now() - 10_000;
//   while (recentTrades.length && recentTrades[0].ts < cutoff) recentTrades.shift();
// }

// round price to tick size
function roundPrice(price: number, tickSize: number): number {
  const precision = Math.log10(1 / tickSize)
  const multiplier = 1 / tickSize;
  return Number((Math.floor(price * multiplier) / multiplier).toFixed(precision));
}

export async function ExecuteTrade(kline: KlineData) {
  const { close, open, turnover, symbol } = kline
  if (investedSymbols.has(symbol)) {
    logger.warn(`${symbol} already invested in`)
    return
  }
  const orderId = await placeOrder({
    symbol,
    closePrice: close,
    priceChange: close - open
  })
  if (orderId) {
    subscribeToTickers([symbol])
  }
  // const i = investedSymbols.get(symbol)
  // setInterval(() => {
  //   console.log('i', i)
  // }, 1000 * 10);
}