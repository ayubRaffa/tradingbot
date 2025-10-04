

import { RestClientV5 } from "bybit-api";
import { Options, prepareOrder } from "./risk-manager";
import logger from "tradingbot_kline/logger";
import { traderBoy } from "tradingbot_kline/alerts/telegram";

export default {
  placeMarketOrder: async function (params: { symbol: string, qty: number }) {
    const { qty } = prepareOrder(params.symbol, 0, params.qty,)
    logger.info("🚀 ~ qty: placeMarketOrder", qty)
    logger.info("🚀 ~ params.qty: placeMarketOrder", params.qty)
    try {
      const order = await new RestClientV5(Options).submitOrder({
        category: "spot",
        orderType: 'Market',
        symbol: params.symbol,
        side: "Buy",
        qty: qty.toString(),
        // triggerDirection: 1,
        timeInForce: "IOC",
        // price: params.closePrice.toString()
        // orderFilter: "StopOrder",
        // triggerPrice: price.toString()
      })
      console.log("🚀 ~ placeOrder ~ order:", order)
      if (!order.result?.orderId) throw Error(order.toString())

      return order.result.orderId
    } catch (error) {
      logger.error("🚀 ~ placeMarketOrder:", error)
      await traderBoy().send(`error placeMarketOrder: ${error.toString()}`)
      return null
      // process.exit(1)
    }
  },
  FindOrder: async function (params: { orderId: string }) {
    logger.info("🚀 ~ orderId:", params.orderId)
    try {
      const response = await new RestClientV5(Options).getHistoricOrders({
        category: "spot",
        orderId: params.orderId,
        // orderFilter: "Order"
      })
      console.log("🚀 ~ result:", response.result.list)
      if (response.result.list.length > 1) {
        console.log("🚀 ~ response.result.list:", response.result.list.length)
        process.exit()
      }
      return response.result.list[0]
    } catch (error) {
      logger.error("🚀 ~ FindOrder:", error)
      await traderBoy().send(`error find order:  ${error.toString()}`)
      process.exit()
    }
  },
  placeTakeProfit: async function (params: { symbol: string, quantity: number, triggerPrice: number }) {
    try {
      const { price, qty } = prepareOrder(params.symbol, params.triggerPrice, params.quantity)
      logger.info("🚀 ~ price: placeTakeProfit", price)
      logger.info("🚀 ~ qty: placeTakeProfit", qty)

      const order = await new RestClientV5(Options).submitOrder({
        category: "spot",
        symbol: params.symbol,
        orderType: 'Market',
        side: "Sell",
        orderFilter: "StopOrder",
        qty: qty.toString(),
        triggerPrice: price.toString(),
        triggerDirection: 1,
        // timeInForce: "GTC"
      })
      logger.info("🚀 ~ submit sell Order placeTakeProfit ~ order:", order)
      if (!order.result?.orderId) throw Error(order.toString())
      return order.result.orderId

    } catch (error) {
      logger.error('Error placeTakeProfit:', error);
      await traderBoy().send(`error: placeTakeProfit: ${error.toString()}`)
      process.exit(1)
    }
  },
  placeStopLoss: async function (params: { symbol: string, quantity: number, triggerPrice: number }) {
    try {
      const { price, qty } = prepareOrder(params.symbol, params.triggerPrice, params.quantity)
      logger.info("🚀 ~ price:", price)
      logger.info("🚀 ~ qty:", qty)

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
      logger.info("🚀 ~ submit sell Order ~ order:", order)
      if (!order.result?.orderId) throw Error("placeStopLoss Error")
      return order.result.orderId

    } catch (error) {
      logger.error('Error processing Kline update:', error);
      await traderBoy().send(`error: placeMarketOrder`)
      process.exit(1)
    }
  },
  amendOrder: async function (params: { symbol: string, sellOrderId: string, nextSL: number }) {
    const { price: newSL } = prepareOrder(params.symbol, params.nextSL, 0)
    logger.info("🚀 ~ newSL:", newSL)
    try {
      const order = await new RestClientV5(Options).amendOrder({
        category: "spot",
        symbol: params.symbol,
        orderId: params.sellOrderId,
        triggerPrice: newSL.toString(),
      })
      logger.info("🚀 ~ amendOrder ~ order:", order)
      if (!order.result?.orderId) throw Error(order.toString())

      return order.result.orderId
    } catch (error) {
      logger.error('Error execution amentOrder:', error);
      await traderBoy().send(`error amendOrder:  ${error.toString()}`)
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
      logger.info("🚀 ~ cancelOrder ~ order:", order)
      if (!order.result?.orderId) throw Error(order.toString())
      return order.result.orderId
    } catch (error) {
      logger.error("🚀 ~ cancelOrder ~ error:", error)
      await traderBoy().send(`error cancelOrder: ${error.toString()}`)
      process.exit()
    }
  },
  exit: async function (params: { symbol: string, qty: number }) {
    logger.info("kill-switch exit, selling all")

    try {
      const { qty } = prepareOrder(params.symbol, 0, params.qty)

      const order = await new RestClientV5(Options).submitOrder({
        category: "spot",
        symbol: params.symbol,
        side: "Sell",
        orderType: "Market",
        // timeInForce:"IOC",
        qty: qty.toString(),
      })
      logger.info("🚀 ~ exitAll ~ order:", order)
      if (!order.result?.orderId) throw Error(order.toString())

      return order.result.orderId

    } catch (error) {
      logger.error("🚀 ~ exitAll ~ error:", error)
      await traderBoy().send(`error exit: ${error}`)
      process.exit()
    }
  }
}

