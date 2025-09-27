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
import { coinsMap } from "tradingbot_kline/candles_Process";


let extraTime = 0

interface values {
  sellingQty?: number,
  // entryPrice?: number,
  usdtValue?: number,
  orderId?: string,
  execFee?: number,
  triggerPrice?: number,
  orderStatus: orderTopic["data"][number]["orderStatus"]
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


const updateInvestedS = (symbol: string, values: values) => {
  if (!investedSymbols.has(symbol)) investedSymbols.set(symbol, { orderStatus: "Waiting" })
  const d = investedSymbols.get(symbol)
  Object.keys(values).forEach(v => {
    if (values[v]) {
      d[v] = values[v]
    }
  })
  // addObjectToFile(key, d)
}


new WebsocketClient(Options)
  .on("update", async (res: any) => {
    if (res.topic === "wallet")
      AvailableBalance(+(res as walletTopic).data[0].totalAvailableBalance)

    if (res.topic === "execution") {
      const { symbol, side, orderId, execPrice, execFee, execQty, execValue } = (res as executionTopic).data[0]
      if (side === "Buy")
        updateInvestedS(symbol, {
          orderId,
          triggerPrice: +execPrice,
          orderStatus: "Filled",
          usdtValue: +execValue,
          sellingQty: +execQty - +execFee,

        })
    }
    if (res.topic === "order") {
      const { symbol, orderStatus, side } = (res as orderTopic).data[0]

      if (side === "Sell" && orderStatus === "Filled") {
        updateInvestedS(symbol, { orderStatus: "Waiting" })
        await unsubscribeFromTickers([symbol])
        investedSymbols.delete(symbol)
      }
    }
  })
  .subscribe(["order", "wallet", "execution"], "v5Private")





export async function handleTickers(res: tickersTopic) {
  const tickerData = Array.isArray(res.data) ? res.data[0] : res.data;
  if (!tickerData || !tickerData.symbol) return;

  const { symbol, lastPrice } = tickerData



  if (!investedSymbols.has(symbol)) {
    logger.error("symbol not stored")
    process.exit(1)
  }

  const { entryPosition, triggerPrice, orderStatus, sellOrderId, sellingQty } = investedSymbols.get(symbol)
  console.log("🚀 ~ handleTickers ~ orderStatus:", orderStatus)

  if (!orderStatus || orderStatus === "Waiting") return


  console.log("🚀 ~ handleTickers ~ entryPosition:", entryPosition)
  console.log("🚀 ~ handleTickers ~ sellingQty:", sellingQty)

  if (orderStatus === "Unfilled") {
    //if order did not execute after a period of time => cancel
    if (entryPosition.ts + (+BOT_CONFIG.KLINE_INTERVAL * 60 * 1000) < Date.now()) {
      console.log("🚀 ~ handleTickers ~ entryPosition.ts:", entryPosition.ts)
      console.count("unfilled")
      updateInvestedS(symbol, { orderStatus: "Waiting" })
      await unsubscribeFromTickers([symbol])
      investedSymbols.delete(symbol)
    }

    if (lastPrice >= entryPosition.entry) {
      console.count("first")
      updateInvestedS(symbol, {
        orderStatus: "Waiting",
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
    updateInvestedS(symbol, {
      sellOrderId,
      message: "placeStopLoss",
      // orderStatus: orderId ? "Untriggered" : "Deactivated"
      orderStatus: "Untriggered"
    })
  }

  if (orderStatus === "Untriggered") {
    //set stp lss
    // update sl if stop lost change
    console.log("🚀 ~ handleTickers ~ entryPosition.xPercent:", entryPosition.xPercent)
    console.log("🚀 ~ handleTickers ~ triggerPrice:", triggerPrice)
    const nextSL = computeSteppedSL(triggerPrice, +lastPrice, entryPosition.xPercent)
    if (nextSL * (1.009) > entryPosition.LastSL) {
      await orders.amendOrder({
        symbol,
        sellOrderId,
        nextSL
      })
      updateInvestedS(symbol, {
        entryPosition: {
          ...entryPosition,
          LastSL: nextSL,
        },
        orderStatus: "Untriggered",
      })
    }

    // take profit
    if ((lastPrice - entryPosition.entry) / entryPosition.entry > TRADING_CONF.ON_TAKE_PROFIT) {
      updateInvestedS(symbol, { orderStatus: "Waiting" })
      await unsubscribeFromTickers([symbol])
      investedSymbols.delete(symbol)
      orders.exit({
        symbol,
        qty: sellingQty,
      })
    }




    //seize prfit
    if (entryPosition?.ts + TRADING_CONF.MAX_POSITION_HOLD + extraTime < Date.now()) {// passed nH after entry
      const key = getKey(symbol)

      const candlesHistory = coinsMap.get(key)
      const isPriceLowerHigh = candlesHistory.find(c => c.kline.close > lastPrice)

      if (isPriceLowerHigh) {
        updateInvestedS(symbol, { orderStatus: "Waiting" })
        await unsubscribeFromTickers([symbol])
        investedSymbols.delete(symbol)
        orders.exit({
          symbol,
          qty: sellingQty,
        })
      } else {
        extraTime += 1000 * 60 * +BOT_CONFIG.KLINE_INTERVAL
      }
    }
    return
  }


}


export async function ExecuteTrade(kline: KlineData) {
  const { close, open, turnover, symbol } = kline
  if (investedSymbols.size) {
    logger.warn(` already investin`)
    logger.info(symbol)
    return
  }

  const { entry, size, stop, priceChangePct } = await decideEntry(close, close - open)
  // const { price, qty } = prepareOrder(symbol, entry, size)
  // const { price: safeStop } = prepareOrder(symbol, stop)

  updateInvestedS(symbol, {
    entryPosition: {
      entry,
      LastSL: stop,
      size,
      xPercent: priceChangePct,
      ts: Date.now(),
    },
    orderStatus: "Unfilled",
  })

  try {
    subscribeToTickers([symbol])
  } catch (error) {
    console.log("🚀 ~ ExecuteTrade:", error)
    await traderBoy().send(`error: ${JSON.stringify(error)}`)
    process.exit()
  }
}