import { RestClientV5, WebsocketClient } from "bybit-api";
import { BOT_CONFIG } from "tradingbot_kline/config";
import logger from "tradingbot_kline/logger";
import { executionTopic, orderTopic, tickersTopic, walletTopic } from "./types";
import { KlineData } from "tradingbot_kline/types";
import { subscribeToTickers, tickSizes, unsubscribeFromTickers } from "tradingbot_kline/api-client";
import { AvailableBalance, computeSteppedSL, decideEntry, roundPrice } from "./risk-manager";
import { addObjectToFile } from "./storage";
import { sleep } from "tradingbot_kline/utiles";



interface values {
  qty?: number,
  entryPrice?: number,
  usdtValue?: number,
  orderId?: string,
  execFee?: number,
  triggerPrice?: number,
  orderStatus?: orderTopic["data"][number]["orderStatus"]
  ts?: number,
  message: string,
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


let investedSymbols = new Map<string, values>()


const updateInvestedS = (key: string, values: values) => {
  if (!investedSymbols.has(key)) investedSymbols.set(key, { message: "new invest" })
  const d = investedSymbols.get(key)
  Object.keys(values).forEach(v => {
    if (values[v]) {
      d[v] = values[v]
    }
  })
  addObjectToFile(key, d)
}


export function handleTickers(res: tickersTopic) {
  const tickerData = Array.isArray(res.data) ? res.data[0] : res.data;
  if (!tickerData || !tickerData.symbol) return;

  if (!investedSymbols.has(tickerData.symbol)) {
    logger.error("symbol not stored")
  }

  const { symbol, lastPrice } = tickerData

  const { orderId, entryPosition, qty, entryPrice, ts, orderStatus } = investedSymbols.get(tickerData.symbol)


  if (orderStatus === "Untriggered") {
    if (ts + (+BOT_CONFIG.KLINE_INTERVAL * 60_000 - 10_000) < Date.now()) {
      console.count("ticker Untriggered")
      logger.warn("Untriggered is too old, cancel order///")
      cancelOrder({
        symbol,
        orderId
      })
    }
    return
  }

  //take profit
  if (+lastPrice > entryPrice * (1 + BOT_CONFIG.ON_TAKE_PROFIT)) {
    console.count("lastprice > entryeprice")
    exitAll({
      symbol,
      qty,
    })
    return
  }
  // if (entryPosition?.ts > Date.now() + (1000 * 60 * 60)) {// passed 1h after entry
  //   //todo
  //   exitAll({
  //     symbol,
  //     qty,
  //   })
  //   return
  // }


  // update sl if stop lost change
  const nextSL = computeSteppedSL(entryPrice, +lastPrice, entryPosition.xPercent)
  console.count("nextSL")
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
      },
      message: "amendOrder"
    })
  }

}

const wsClient = new WebsocketClient(Options)


wsClient.subscribe(["order", "execution", "position", "wallet"], "v5Private")

wsClient.on("update", async (res: any) => {
  console.log("🚀 ~ res.topic:", res.topic)
  if (res.topic.includes("tickers"))
    handleTickers(res)

  if (res.topic === "wallet")
    AvailableBalance(+(res as walletTopic).data[0].totalAvailableBalance)

  if (res.topic === "execution") {
    const { symbol, execFee, execId, execQty, execTime, orderId, execValue, execPrice, side } = (res as executionTopic).data[0]
    console.log("🚀 ~ execQty:", execQty)
    if (side === "Buy") {
      updateInvestedS(symbol, {
        orderId,
        usdtValue: +execValue,
        entryPrice: +execPrice,
        qty: +execQty,
        execFee: +execFee,
        message: "buy execution"
      })
    }
    console.count("execution")

  }
  if (res.topic === "order") {
    const { orderId, symbol, side, triggerPrice, orderStatus, qty, cumExecQty, cumExecFee } = (res as orderTopic).data[0]
    if (side === "Buy") {
      updateInvestedS(symbol, {
        orderId,
        triggerPrice: +triggerPrice,
        orderStatus,
        message: "buy order",
        usdtValue: +qty,
        qty: +cumExecQty,

      })
      console.count("order buy")
      if (orderStatus === "Filled") {

        console.count("filled")
        updateInvestedS(symbol, {
          qty: +cumExecQty,
          message: "filled"
        })
      } else
        if (orderStatus === "Triggered") {
          await sleep(2000)
          console.count("triggered")
          placeStopLoss({
            symbol,
            quantity: +cumExecQty - +cumExecFee,
            triggerPrice: investedSymbols.get(symbol).entryPosition.LastSL
          })
        } else
          if (orderStatus === "Deactivated") {
            console.count("diactivated")
            investedSymbols.delete(symbol)
            unsubscribeFromTickers([symbol])
          }

    } else {
      if (orderStatus === "Filled") {
        console.count("sell filled")
        //todo store data (optional)
        investedSymbols.delete(symbol)
        unsubscribeFromTickers([symbol])
      }
    }
  }
})
wsClient.on("exception", (exception) => {
  console.log("🚀 ~ exception:", exception)
})
wsClient.on("open", () => {
  logger.info('WebSocket connected to Bybit private Kline stream');
  console.log('✅ WebSocket connected to Bybit private Kline stream');
},)
wsClient.on("open", (data: any) => {
  if (data.op === 'subscribe') {
    logger.info('Subscribed to Kline stream', { requestId: data.req_id });
    console.log('✅ Subscribed to Kline stream:', data.req_id || 'unknown');
  }
})
wsClient.on("close", () => {
  logger.warn('WebSocket private connection closed');
  console.log('WebSocket private connection closed');
})


async function placeOrder(params: { symbol: string, closePrice: number, priceChange: number }) {
  const { active, entry, partialTake, risk, size, stop, priceChangePct } = decideEntry(params.closePrice, params.priceChange)
  const roundedSize = roundPrice(size, tickSizes[params.symbol])
  const roundedEntry = roundPrice(entry, tickSizes[params.symbol])
  updateInvestedS(params.symbol, {
    entryPosition: {
      entry: roundedEntry,
      LastSL: stop,
      size: roundedSize,
      xPercent: priceChangePct,
      ts: Date.now(),
    },
    message: "placeOrder"
  })
  try {
    const order = await new RestClientV5(Options).submitOrder({
      category: "spot",
      orderType: 'Market',
      symbol: params.symbol,
      side: "Buy",
      qty: roundedSize.toString(),
      triggerDirection: 1,
      timeInForce: "GTC",
      orderFilter: "StopOrder",
      triggerPrice: roundedEntry.toString()
    })
    console.count("second")
    console.log("🚀 ~ placeOrder ~ order:", order)

    return order.result.orderId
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
    orderFilter: "StopOrder",
    qty: roundedQuantity.toString(),
    triggerPrice: roundedTP.toString(),
    triggerDirection: 2,
    timeInForce: "GTC"
  })
  console.log("🚀 ~ submitOrder ~ order:", order)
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
    console.log("🚀 ~ amendOrder ~ order:", order.result)
    return order.result.orderId
  } catch (error) {
    logger.error(error)
  }
}
async function cancelOrder(params: { symbol: string, orderId: string }) {
  try {
    const order = await new RestClientV5(Options).cancelOrder({
      category: "spot",
      symbol: params.symbol,
      orderId: params.orderId,
      orderFilter: "StopOrder",
    })
    console.log("🚀 ~ cancelOrder ~ order:", order.result)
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



export async function ExecuteTrade(kline: KlineData) {
  const { close, open, turnover, symbol } = kline
  if (investedSymbols.has(symbol)) {
    logger.warn(`${symbol} already invested in`)
    return
  }
  console.count("first")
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