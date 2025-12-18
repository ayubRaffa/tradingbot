

import { RestClientV5 } from "bybit-api";
import { traderBoy } from "alerts/telegram";
import { WsOptions } from "./config";
import { floorToStep, getSymbol } from "utils";
import { instruments } from "api";

export function prepareOrder(symbol: string, rawPrice: number, rawQty: number) {
  const instrument = instruments[symbol];

  const { basePrecision, tickSize, quotePrecision } = instrument;

  let price = rawPrice;

  if (rawPrice) {
    price = floorToStep(price, quotePrecision);
    price = floorToStep(price, tickSize);
  }

  if (!rawQty) return { price };

  // align qty
  let qty = rawQty;
  qty = floorToStep(qty, basePrecision);

  //todo // enforce notional
  // const notional = price * qty;
  // if (notional < minOrderAmt) {
  //   // bump qty up to minimum notional
  //   qty = floorToStep(minOrderAmt / price, qtyStep);
  // }

  return { price, qty };
}

export default {
  placeMarketOrder: async function (params: { key: string, qty: number }) {
    try {
      const symbol = getSymbol(params.key)
      const { qty } = prepareOrder(symbol, 0, params.qty,)
      const order = await new RestClientV5(WsOptions).submitOrder({
        category: "spot",
        orderType: 'Market',
        symbol,
        side: "Buy",
        qty: qty.toString(),
        orderLinkId: `${params.key}.${Date.now()}`,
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
      console.error("🚀 ~ placeMarketOrder:", error)
      await traderBoy().send(`error placeMarketOrder: ${error.retMsg.toString()}`)
      return null
      // process.exit(1)
    }
  },
  FindOrder: async function (params: { orderId: string }) {
    console.info("🚀 ~ orderId:", params.orderId)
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
      console.error("🚀 ~ FindOrder:", error)
      await traderBoy().send(`error find order:  ${error.toString()}`)
      process.exit()
    }
  },
  placeTakeProfit: async function (params: { key: string, quantity: number, triggerPrice: number }) {
    try {
      const symbol = getSymbol(params.key)

      const { price, qty } = prepareOrder(symbol, params.triggerPrice, params.quantity)

      const order = await new RestClientV5(WsOptions).submitOrder({
        category: "spot",
        symbol,
        orderType: 'Market',
        side: "Sell",
        orderFilter: "StopOrder",
        qty: qty.toString(),
        triggerPrice: price.toString(),
        triggerDirection: 1,
        orderLinkId: `${params.key}.tp`,
        // timeInForce: "GTC"
      })
      console.info("🚀 ~ submit sell Order placeTakeProfit ~ order:", order)
      if (!order.result?.orderId) throw order
      return order.result.orderId

    } catch (error) {
      console.error('Error placeTakeProfit:', error);
      await traderBoy().send(`error: placeTakeProfit:  ${error.retMsg}`)
    }
  },
  placeStopLoss: async function (params: { key: string, quantity: number, triggerPrice: number }) {
    try {
      const symbol = getSymbol(params.key)
      const { price, qty } = prepareOrder(symbol, params.triggerPrice, params.quantity)

      const order = await new RestClientV5(WsOptions).submitOrder({
        category: "spot",
        symbol,
        orderType: 'Market',
        side: "Sell",
        orderFilter: "StopOrder",
        qty: qty.toString(),
        triggerPrice: price.toString(),
        orderLinkId: `${params.key}.sl`,
        triggerDirection: 2,
        // timeInForce: "GTC"
      })
      console.info(`place sl order: ${JSON.stringify(order)}`);
      if (!order.result?.orderId) throw order
      return order.result.orderId

    } catch (error) {
      console.error(`place sl error: ${error}`);
      await traderBoy().send(`error: placeMarketOrder,  ${error.retMsg}}`)
      process.exit(1)
    }
  },
  amendOrder: async function (params: { key: string, nextSL: number }) {
    try {
      const symbol = getSymbol(params.key)
      const { price: newSL } = prepareOrder(symbol, params.nextSL, 0)
      const order = await new RestClientV5(WsOptions).amendOrder({
        category: "spot",
        symbol,
        orderLinkId: `${params.key}.${Date.now()}.sl`,
        triggerPrice: newSL.toString(),
      })
      console.info(`amend order order: ${JSON.stringify(order)}`);
      if (!order.result?.orderId) throw order

      return order.result.orderId
    } catch (error) {
      console.error(`amend order error: ${error}`);
      await traderBoy().send(`error amendOrder:   ${error.retMsg}`)
    }
  },
  cancelOrder: async function (params: { key: string, sellOrderLinkId: string }) {
    try {
      const symbol = getSymbol(params.key)
      const order = await new RestClientV5(WsOptions).cancelOrder({
        category: "spot",
        symbol,
        orderLinkId: params.sellOrderLinkId,
        orderFilter: "StopOrder",
      })
      console.info(`cancel order: ${JSON.stringify(order)}`);
      if (!order.result?.orderId) throw order
      return order.result.orderId
    } catch (error) {
      console.error(`cancel order error: ${error.retMsg}`);

    }
  },
  exit: async function (params: { key: string, qty: number }) {
    console.info("kill-switch exit, selling all")
    const symbol = getSymbol(params.key)

    try {
      const { qty } = prepareOrder(symbol, 0, params.qty)

      const order = await new RestClientV5(WsOptions).submitOrder({
        category: "spot",
        symbol: symbol,
        side: "Sell",
        orderType: "Market",
        orderLinkId: `${params.key}.${Date.now()}.sell`,
        // timeInForce:"IOC",
        qty: qty.toString(),
      })
      console.info(`exit order: ${JSON.stringify(order)}`);
      if (!order.result?.orderId) throw order

      return order.result.orderId

    } catch (error) {
      console.error(`exit error: ${error.retMsg}`);
      await traderBoy().send(`error exit: ${JSON.stringify(error)}`)
      return null
    }
  }
}

