import { RestClientV5, WebsocketClient } from "bybit-api";
import { BOT_CONFIG, TRADING_CONF } from "tradingbot_kline/config";
import logger from "tradingbot_kline/logger";
import { executionTopic, orderTopic, tickersTopic, walletTopic } from "./types";
import { KlineData } from "tradingbot_kline/types";
import { subscribeToTickers, unsubscribeFromTickers } from "tradingbot_kline/api-client";
import { AvailableBalance, computeSteppedSL, decideEntry, Options, prepareOrder } from "./risk-manager";
import { addObjectToFile, getKey } from "../utiles";
import { traderBoy } from "tradingbot_kline/alerts/telegram";
import orders from "./orders";
import { CandleKline } from "tradingbot_kline/candles_Prossess";



interface values {
  sellingQty?: number,
  // entryPrice?: number,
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
  if (!investedSymbols.has(key)) investedSymbols.set(key, { message: "new invest", orderStatus: "Waiting" })
  const d = investedSymbols.get(key)
  Object.keys(values).forEach(v => {
    if (values[v]) {
      d[v] = values[v]
    }
  })
  console.log('investedSymbols.get(key)', investedSymbols.get(key).orderStatus)
  // addObjectToFile(key, d)
}


new WebsocketClient(Options)
  .on("update", async (res: any) => {
    console.log("🚀 ~ res:", res)
    if (res.topic === "wallet")
      AvailableBalance(+(res as walletTopic).data[0].totalAvailableBalance)

    if (res.topic === "execution") {
      const { symbol, side, orderId, execPrice, execFee, execQty, execValue } = (res as executionTopic).data[0]
      if (side === "Buy")
        updateInvestedS(getKey(symbol), {
          orderId,
          triggerPrice: +execPrice,
          orderStatus: "Filled",
          usdtValue: +execValue,
          sellingQty: +execQty - +execFee,
          message: "filled",

        })
    }
    if (res.topic === "order") {
      const { symbol, orderStatus, side } = (res as orderTopic).data[0]
      const key = getKey(symbol)

      if (side === "Sell" && orderStatus === "Filled") {
        investedSymbols.delete(key)
        unsubscribeFromTickers([symbol])
      }
    }
  })
  .subscribe(["order", "wallet", "execution"], "v5Private")





export async function handleTickers(res: tickersTopic) {
  const tickerData = Array.isArray(res.data) ? res.data[0] : res.data;
  if (!tickerData || !tickerData.symbol) return;

  const key = getKey(tickerData.symbol)


  if (!investedSymbols.has(key)) {
    logger.error("symbol not stored")
    process.exit(1)
  }

  const { entryPosition, triggerPrice, orderStatus, sellOrderId, sellingQty } = investedSymbols.get(key)
  console.log("🚀 ~ handleTickers ~ orderStatus:", orderStatus)

  if (!orderStatus || orderStatus === "Waiting") return

  const { symbol, lastPrice } = tickerData

  console.log("🚀 ~ handleTickers ~ entryPosition:", entryPosition)
  console.log("🚀 ~ handleTickers ~ sellingQty:", sellingQty)

  if (orderStatus === "Unfilled") {
    //if order did not execute after a period of time => cancel
    if (entryPosition.ts + (+BOT_CONFIG.KLINE_INTERVAL * 60 * 1000) < Date.now()) {
      console.log("🚀 ~ handleTickers ~ entryPosition.ts:", entryPosition.ts)
      console.count("unfilled")
      investedSymbols.delete(key)
      unsubscribeFromTickers([symbol])
    }

    if (lastPrice >= entryPosition.entry) {
      console.count("first")
      updateInvestedS(key, {
        orderStatus: "Waiting",
        message: "",
      })
      const orderId = await orders.placeMarketOrder({
        symbol,
        qty: entryPosition.size
      })
      console.log("🚀 ~ handleTickers ~ orderId:", orderId)
      // const order = await orders.FindOrder({ orderId })
      // console.log("🚀 ~ handleTickers ~ order:", order)
      // updateInvestedS(key, {
      //   orderId,
      //   triggerPrice: +order.avgPrice,
      //   orderStatus: "Filled",
      //   usdtValue: +order.cumExecValue,
      //   sellingQty: +order.cumExecQty - +order.cumExecFee,
      //   message: "filled",
      // })

    }

    return
  }


  if (orderStatus === "Filled") {
    const sellOrderId = await orders.placeStopLoss({
      symbol,
      quantity: sellingQty,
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
    console.log("🚀 ~ handleTickers ~ entryPosition.xPercent:", entryPosition.xPercent)
    console.log("🚀 ~ handleTickers ~ triggerPrice:", triggerPrice)
    const nextSL = computeSteppedSL(triggerPrice, +lastPrice, entryPosition.xPercent)
    if (nextSL > entryPosition.LastSL) {
      // const { price } = prepareOrder(symbol, nextSL)
      const orderId = await orders.amendOrder({
        symbol,
        sellOrderId,
        nextSL
      })
      updateInvestedS(key, {
        entryPosition: {
          ...entryPosition,
          LastSL: nextSL,
        },
        orderStatus: "Untriggered",
        message: "amendOrder"
      })
    }
  }

  // take profit
  // if (+lastPrice > entryPrice * (1 + BOT_CONFIG.ON_TAKE_PROFIT)) {
  //   console.count("lastprice > entryeprice")
  //   exitAll({
  //     symbol,
  //     qty,
  //   })
  //   return
  // }
  if (entryPosition?.ts > Date.now() + TRADING_CONF.MAX_POSITION_HOLD) {// passed nH after entry
    //todo
    const candlesHistory = CandleKline.get(getKey(symbol))
    const isPriceLower = candlesHistory.find(c => c.kline.close > lastPrice)

    if (isPriceLower)
      orders.exit({
        symbol,
        qty: sellingQty,
      })
    return
  }


}


export async function ExecuteTrade(kline: KlineData) {
  const { close, open, turnover, symbol } = kline
  const key = getKey(symbol)
  if (investedSymbols.has(key)) {
    logger.warn(`${symbol} already invested in`)
    return
  }

  const { entry, size, stop, priceChangePct } = await decideEntry(close, close - open)
  // const { price, qty } = prepareOrder(symbol, entry, size)
  // const { price: safeStop } = prepareOrder(symbol, stop)

  updateInvestedS(getKey(symbol), {
    entryPosition: {
      entry,
      LastSL: stop,
      size,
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