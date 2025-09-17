import { RestClientV5, WebsocketClient } from "bybit-api";
import { BOT_CONFIG } from "tradingbot_kline/config";
import logger from "tradingbot_kline/logger";
import { executionTopic, orderTopic, walletTopic } from "./types";

interface values {
  sl?: number,
  qte?: number,
  entryPrice?: number,
  usdtValue?: number,
  orderId?: string,
  execFee?: number,
  triggerPrice?: number,
  orderStatus?: orderTopic["data"][number]["orderStatus"]
  entryPosition?: {
    size: number,
    InitialStop: number,
    entry: number,
    xPercent: number
  }
}

const api = process.env.TRADING_MODE !== "LIVE"
  ? {
    demoTrading: true,
    key: process.env.BYBIT_DEMO_KEY,
    secret: process.env.BYBIT_DEMO_SECRET
  }
  : {
    demoTrading: false,
    key: process.env.BYBIT_LIVE_KEY,
    secret: process.env.BYBIT_LIVE_SECRET
  }

const Options = {
  key: api.key,
  secret: api.secret,
  demoTrading: api.demoTrading
}

let AvailableBalance: number = BOT_CONFIG.INITIAL_BALLANCE
let investedSymbols = new Map<string, values>()
const updateInvestedS = (key: string, values: values) => {
  if (!investedSymbols.has(key)) investedSymbols.set(key, {})
  const d = investedSymbols.get(key)
  Object.values(values).forEach(v => {
    d[v] = values[v]
  })
}

const client = new RestClientV5(Options)

const wsClient = new WebsocketClient(Options)

wsClient.subscribe(["order", "execution", "outboundAccountInfo", "executionReport", "position", "wallet"])

wsClient.on("update", (res: executionTopic | orderTopic | walletTopic) => {
  if (res.topic !== "wallet") {

    console.log("🚀 ~ res:", res)
  }
  if (res.topic = "wallet") {

    AvailableBalance = +(res as walletTopic).data[0].totalAvailableBalance
  }
  //todo update investedSymbols
  if (res.topic = "execution") {
    const { symbol, execFee, execId, execQty, execTime, orderId, execValue, execPrice, side } = (res as executionTopic).data[0]
    if (side === "Buy") {
      updateInvestedS(symbol, {
        orderId,
        usdtValue: +execValue,
        entryPrice: +execPrice,
        qte: +execQty,
        execFee: +execFee
      })
    }

  }
  if (res.topic = "order") {
    const { orderId, symbol, side, triggerPrice, orderStatus, cumExecQty } = (res as orderTopic).data[0]
    if (side === "Buy") {
      updateInvestedS(symbol, {
        triggerPrice: +triggerPrice,
        orderStatus
      })
      if (orderStatus === "Triggered") {
        placeStopLoss({
          symbol,
          quantity: +cumExecQty,
          triggerPrice: investedSymbols.get(symbol).entryPosition.InitialStop
        })
      }
    } else {
      if (orderStatus === "Filled") {
        //todo store data (optional)
        investedSymbols.set(symbol, {})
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



export async function placeOrder(params: { symbol: string, closePrice: number, priceChange: number }) {
  const { active, entry, partialTake, risk, size, stop, priceChangePct } = decideEntry(params.symbol, params.closePrice, params.priceChange)
  updateInvestedS(params.symbol, {
    entryPosition: {
      entry,
      InitialStop: stop,
      size,
      xPercent: priceChangePct
    }
  })
  try {
    const order = await client.submitOrder({
      category: "spot",
      orderType: 'Market',
      // price: entry.toString(),
      symbol: params.symbol,
      side: "Buy",
      qty: size.toString(),
      triggerDirection: 1,
      timeInForce: "GTC",
      triggerPrice: entry.toString()
    })
    console.log("🚀 ~ placeOrder ~ order:", order)

    return order.result.orderId
  } catch (error) {
    console.log("🚀 ~ placeOrder ~ error:", error)
    return null
  }
}

async function placeStopLoss(params: { symbol: string, quantity: number, triggerPrice: number }) {
  const order = await client.submitOrder({
    category: "spot",
    symbol: params.symbol,
    orderType: 'Market',
    side: "Sell",
    qty: params.quantity.toString(),
    triggerPrice: params.triggerPrice.toString(),
    triggerDirection: 2,
    timeInForce: "GTC"
  })
  console.log("🚀 ~ placeOrder ~ order:", order)
  return order.result.orderId
}
export async function amendOrder(params: { symbol: string, orderId: string, currentPrice: number }) {
  const { entry, xPercent } = investedSymbols.get(params.symbol).entryPosition
  const nextSL = computeSteppedSL(entry, params.currentPrice, xPercent)
  const order = await client.amendOrder({
    category: "spot",
    symbol: params.symbol,
    orderId: params.orderId,
    triggerPrice: nextSL.toString(),
  })
  console.log("🚀 ~ placeOrder ~ order:", order.result)
  return order.result.orderId
}

export async function exitAll(params: { symbol: string, qty: number }) {
  logger.warn("kill-switch exit, selling all")
  try {
    const order = await client.submitOrder({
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

function decideEntry(symbol: string, currentPrice: number, priceChange: number) {
  const riskPct = BOT_CONFIG.RISK_PERCENT


  const entry = currentPrice + (currentPrice * 1.05)
  const priceChangePct = priceChange * currentPrice / 100
  const stop = computeSteppedSL(entry, currentPrice, priceChangePct) //todo atr
  const risk = entry - stop
  const dollarRisk = risk * riskPct
  const size = dollarRisk / risk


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

  const x = xPercent / 100;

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

  return sl;
}
