

import { RestClientV5 } from "bybit-api";
import { Options, prepareOrder } from "./risk-manager";
import logger from "tradingbot_kline/logger";
import { traderBoy } from "tradingbot_kline/alerts/telegram";

export default {
  placeMarketOrder: async function (params: { symbol: string, qty: number }) {
    try {
      const order = await new RestClientV5(Options).submitOrder({
        category: "spot",
        orderType: 'Market',
        symbol: params.symbol,
        side: "Buy",
        qty: params.qty.toString(),
        // triggerDirection: 1,
        timeInForce: "IOC",
        // price: params.closePrice.toString()
        // orderFilter: "StopOrder",
        // triggerPrice: price.toString()
      })
      console.count("second")
      console.log("🚀 ~ placeOrder ~ order:", order)

      return order.result.orderId
    } catch (error) {

    }
  },
  order: async function (params: { orderId: string }) {
    try {
      const result = await new RestClientV5(Options).getHistoricOrders({
        category: "spot",
        orderId: params.orderId,
        orderFilter: "Order"
      })
      console.log("🚀 ~ result:", result.result.list)
      return result.result.list[0]
    } catch (error) {
      console.log("🚀 ~ placeMarketOrder:", error)
      await traderBoy().send(`error: ${JSON.stringify(error)}`)
      process.exit()
    }
  },
  placeStopLoss: async function (params: { symbol: string, quantity: number, triggerPrice: number }) {
    try {
      const { price, qty } = prepareOrder(params.symbol, params.triggerPrice, params.quantity)

      const order = await new RestClientV5(Options).submitOrder({
        category: "spot",
        symbol: params.symbol,
        orderType: 'Market',
        side: "Sell",
        orderFilter: "StopOrder",
        qty: qty.toString(),
        triggerPrice: price.toString(),
        triggerDirection: 2,
        // timeInForce: "GTC"
      })
      console.log("🚀 ~ submit sell Order ~ order:", order)
      if (!order.result?.orderId) throw { order, price, qty }
      return order.result.orderId

    } catch (error) {
      logger.error('Error processing Kline update:', error);
      await traderBoy().send(`error: ${JSON.stringify(error)}`)
      process.exit()
    }
  },
  amendOrder: async function (params: { symbol: string, sellOrderId: string, nextSL: number }) {
    const { price: newTriggerPrice } = prepareOrder(params.symbol, params.nextSL, 0)
    try {
      const order = await new RestClientV5(Options).amendOrder({
        category: "spot",
        symbol: params.symbol,
        orderId: params.sellOrderId,
        triggerPrice: newTriggerPrice.toString(),
      })
      console.log("🚀 ~ amendOrder ~ order:", order)
      if (!order.result?.orderId) throw { order, nextSl: params.nextSL, newTriggerPrice }
      return order.result.orderId
    } catch (error) {
      logger.error('Error execution amentOrder:', error);
      await traderBoy().send(`error: ${JSON.stringify(error)}`)
      process.exit()
    }
  },
  cancelOrder: async function (params: { symbol: string, orderId: string }) {
    try {
      const order = await new RestClientV5(Options).cancelOrder({
        category: "spot",
        symbol: params.symbol,
        orderId: params.orderId,
        orderFilter: "StopOrder",
      })
      console.log("🚀 ~ cancelOrder ~ order:", order)
      if (!order.result?.orderId) throw { order }
      return order.result.orderId
    } catch (error) {
      console.log("🚀 ~ cancelOrder ~ error:", error)
      await traderBoy().send(`error: ${JSON.stringify(error)}`)
      process.exit()
    }
  },
  exitAll: async function (params: { symbol: string, qty: number }) {
    logger.warn("kill-switch exit, selling all")
    try {
      const order = await new RestClientV5(Options).submitOrder({
        category: "spot",
        symbol: params.symbol,
        side: "Sell",
        orderType: "Market",
        // timeInForce:"IOC",
        qty: params.qty.toString(),
      })
      console.log("🚀 ~ exitAll ~ order:", order)
      if (!order.result?.orderId) throw { order, qty: params.qty }
      return order.result.orderId

    } catch (error) {
      console.log("🚀 ~ exitAll ~ error:", error)
      await traderBoy().send(`error: ${JSON.stringify(error)}`)
      process.exit()
    }
  }
}