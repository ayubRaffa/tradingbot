import { RestClientV5, WebsocketClient } from "bybit-api";
import { BOT_CONFIG } from "tradingbot_kline/config";
import logger from "tradingbot_kline/logger";
import { executionTopic, orderTopic, tickersTopic, walletTopic } from "./types";
import { KlineData } from "tradingbot_kline/types";
import { subscribeToTickers, unsubscribeFromTickers } from "tradingbot_kline/api-client";
import { AvailableBalance, computeSteppedSL, decideEntry, Options, prepareOrder } from "./risk-manager";
import { addObjectToFile, getKey } from "../utiles";
import { traderBoy } from "tradingbot_kline/alerts/telegram";
import orders from "./orders";



interface values {
  qty?: number,
  entryPrice?: number,
  usdtValue?: number,
  orderId?: string,
  execFee?: number,
  triggerPrice?: number,
  orderStatus: orderTopic["data"][number]["orderStatus"]
  message: string,
  sellOrderId?: string
  entryPosition?: {
    ts: number,
    size: number,
    LastSL: number,
    entry: number,
    xPercent: number
  }
}


let investedSymbols = new Map<string, values>()


const updateInvestedS = (key: string, values: values) => {
  if (!investedSymbols.has(key)) investedSymbols.set(key, { message: "new invest", orderStatus: "" })
  const d = investedSymbols.get(key)
  Object.keys(values).forEach(v => {
    if (values[v]) {
      d[v] = values[v]
    }
  })
  addObjectToFile(key, d)
}


new WebsocketClient(Options)
  .on("update", async (res: any) => {
    // if (res.topic.includes("tickers"))
    //   handleTickers(res)

    if (res.topic === "wallet")
      AvailableBalance(+(res as walletTopic).data[0].totalAvailableBalance)

    if (res.topic === "order") {
      const { symbol, orderStatus, side } = (res as orderTopic).data[0]
      const key = getKey(symbol)

      if (side === "Sell" && orderStatus === "Filled") {
        investedSymbols.delete(key)
        unsubscribeFromTickers([symbol])
      }
    }
  })
  .subscribe(["order", "wallet"], "v5Private")






export async function handleTickers(res: tickersTopic) {
  const tickerData = Array.isArray(res.data) ? res.data[0] : res.data;
  if (!tickerData || !tickerData.symbol) return;

  const key = getKey(tickerData.symbol)


  if (!investedSymbols.has(key)) {
    logger.error("symbol not stored")
  }

  const { symbol, lastPrice } = tickerData

  const { entryPosition, qty, entryPrice, orderStatus, sellOrderId } = investedSymbols.get(key)


  if (orderStatus === "Unfilled") {
    if (lastPrice >= entryPosition.entry) {
      const orderId = await orders.placeMarketOrder({
        symbol, qty: entryPosition.size
      })
      const order = await orders.order({ orderId })
      updateInvestedS(key, {
        orderId,
        triggerPrice: +order.avgPrice,
        orderStatus: "Filled",
        usdtValue: +order.cumExecValue,
        qty: +order.cumExecQty - +order.cumExecFee,
        message: "filled",

      })
      return
    }
    //if order did not execute after a period of time => cancel
    if (entryPosition.ts + (+BOT_CONFIG.KLINE_INTERVAL * 60 * 1000) < Date.now()) {
      console.log("🚀 ~ handleTickers ~ entryPosition.ts:", entryPosition.ts)
      console.count("unfilled")
      investedSymbols.delete(key)
      unsubscribeFromTickers([symbol])
    }
    return
  }


  if (orderStatus === "Filled") {
    const sellOrderId = await orders.placeStopLoss({
      symbol,
      quantity: qty,
      triggerPrice: entryPosition.LastSL
    })
    updateInvestedS(key, {
      sellOrderId,
      message: "placeStopLoss",
      // orderStatus: orderId ? "Untriggered" : "Deactivated"
      orderStatus: "Untriggered"
    })
  }

  if (orderStatus === "Untriggered") {
    // update sl if stop lost change
    const nextSL = computeSteppedSL(entryPrice, +lastPrice, entryPosition.xPercent)
    if (nextSL > entryPosition.LastSL) {
      const { price } = prepareOrder(symbol, nextSL)
      const orderId = await orders.amendOrder({
        symbol,
        sellOrderId,
        nextSL: price
      })
      updateInvestedS(key, {
        entryPosition: {
          ...entryPosition,
          LastSL: price,
        },
        orderStatus: "Untriggered",
        message: "amendOrder"
      })
    }
  }

  //take profit
  // if (+lastPrice > entryPrice * (1 + BOT_CONFIG.ON_TAKE_PROFIT)) {
  //   console.count("lastprice > entryeprice")
  //   exitAll({
  //     symbol,
  //     qty,
  //   })
  //   return
  // }
  // if (entryPosition?.ts > Date.now() + (1000 * 60 * 60)) {// passed 1h after entry
  //   //todo
  //   exitAll({
  //     symbol,
  //     qty,
  //   })
  //   return
  // }


}


export async function ExecuteTrade(kline: KlineData) {
  const { close, open, turnover, symbol } = kline
  const key = getKey(symbol)
  if (investedSymbols.has(key)) {
    logger.warn(`${symbol} already invested in`)
    return
  }

  const { active, entry, partialTake, risk, size, stop, priceChangePct } = await decideEntry(close, close - open)
  const { price, qty } = prepareOrder(symbol, entry, size)
  const { price: safeStop } = prepareOrder(symbol, stop)

  updateInvestedS(symbol, {
    entryPosition: {
      entry: price,
      LastSL: safeStop,
      size: qty,
      xPercent: priceChangePct,
      ts: Date.now(),
    },
    orderStatus: "Unfilled",
    message: "placeOrder"
  })

  try {
    subscribeToTickers([symbol])
  } catch (error) {
    console.log("🚀 ~ ExecuteTrade:", error)
    await traderBoy().send(`error: ${JSON.stringify(error)}`)
    process.exit()
  }
}