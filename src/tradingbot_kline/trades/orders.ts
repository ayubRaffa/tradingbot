

import { RestClientV5 } from "bybit-api";
import { prepareOrder } from "./risk-manager";
import logger from "tradingbot_kline/logger";
import { traderBoy } from "tradingbot_kline/alerts/telegram";
import { WsOptions } from "./config";

export default {
  placeTrallingStop: async function (params: { symbol: string, trigger: number, xpercent: number }) {
    const { price: trailingStop } = prepareOrder(params.symbol, params.xpercent * params.trigger / 100, 0)
    traderBoy().send(`trailingStop: ${trailingStop}`);
    try {
      const order = await new RestClientV5(WsOptions).setTradingStop({
        category: "spot",
        symbol: params.symbol,
        trailingStop: trailingStop.toString(),
        // price: params.closePrice.toString()
        // orderFilter: "StopOrder",
        positionIdx: 0
      })
      traderBoy().send(`order.result: ${order.result}`);
      console.log("🚀 ~ placeOrder ~ order:", order.result)
      if (!order.result) throw order

      return order.result
    } catch (error) {
      logger.error("🚀 ~ placeMarketOrder:", error)
      await traderBoy().send(`error placeMarketOrder: ${error.toString()}`)
      return null
      // process.exit(1)
    }
  },
  placeMarketOrder: async function (params: { symbol: string, qty: number }) {
    const { qty } = prepareOrder(params.symbol, 0, params.qty,)
    logger.info("🚀 ~ qty: placeMarketOrder", qty)
    logger.info("🚀 ~ params.qty: placeMarketOrder", params.qty)
    try {
      const order = await new RestClientV5(WsOptions).submitOrder({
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
      if (!order.result?.orderId) throw order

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
      const response = await new RestClientV5(WsOptions).getHistoricOrders({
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
      logger.info(`placeTakeProfit price: ${price}`);
      logger.info(`placeTakeProfit qty: ${qty}`);

      const order = await new RestClientV5(WsOptions).submitOrder({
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
      if (!order.result?.orderId) throw order
      return order.result.orderId

    } catch (error) {
      logger.error('Error placeTakeProfit:', error);
      await traderBoy().send(`error: placeTakeProfit:  ${JSON.stringify(error)}`)
    }
  },
  placeStopLoss: async function (params: { symbol: string, quantity: number, triggerPrice: number }) {
    try {
      const { price, qty } = prepareOrder(params.symbol, params.triggerPrice, params.quantity)
      logger.info(`price: ${price}`);
      logger.info(`qty: ${qty}`);

      const order = await new RestClientV5(WsOptions).submitOrder({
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
      logger.info(`placesl order: ${JSON.stringify(order)}`);
      if (!order.result?.orderId) throw order
      return order.result.orderId

    } catch (error) {
      logger.error(`placesl error: ${error}`);
      await traderBoy().send(`error: placeMarketOrder,  ${JSON.stringify(error)}`)
      process.exit(1)
    }
  },
  amendOrder: async function (params: { symbol: string, sellOrderId: string, nextSL: number }) {
    const { price: newSL } = prepareOrder(params.symbol, params.nextSL, 0)
    logger.info(`newSL ${newSL}`)
    try {
      const order = await new RestClientV5(WsOptions).amendOrder({
        category: "spot",
        symbol: params.symbol,
        orderId: params.sellOrderId,
        triggerPrice: newSL.toString(),
      })
      logger.info(`amendorder order: ${JSON.stringify(order)}`);
      if (!order.result?.orderId) throw order

      return order.result.orderId
    } catch (error) {
      logger.error(`amend order error: ${error}`);
      await traderBoy().send(`error amendOrder:   ${JSON.stringify(error)}`)
    }
  },
  cancelOrder: async function (params: { symbol: string, orderId: string }) {
    try {
      const order = await new RestClientV5(WsOptions).cancelOrder({
        category: "spot",
        symbol: params.symbol,
        orderId: params.orderId,
        orderFilter: "StopOrder",
      })
      logger.info(`cancelorder: ${JSON.stringify(order)}`);
      if (!order.result?.orderId) throw order.result
      return order.result.orderId
    } catch (error) {
      logger.error(`cancel order error: ${error}`);

    }
  },
  exit: async function (params: { symbol: string, qty: number }) {
    logger.info("kill-switch exit, selling all")

    try {
      const { qty } = prepareOrder(params.symbol, 0, params.qty)

      const order = await new RestClientV5(WsOptions).submitOrder({
        category: "spot",
        symbol: params.symbol,
        side: "Sell",
        orderType: "Market",
        // timeInForce:"IOC",
        qty: qty.toString(),
      })
      logger.info(`exit order: ${JSON.stringify(order)}`);
      if (!order.result?.orderId) throw order

      return order.result.orderId

    } catch (error) {
      logger.error(`exit error: ${error}`);
      await traderBoy().send(`error exit: ${JSON.stringify(error)}`)
    }
  }
}

