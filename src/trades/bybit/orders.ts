


import { RestClientV5 } from "bybit-api";
import { traderBoy } from "alerts/telegram";
import { adjustBybitValue, getKeySections, KeyToLinkId } from "utils";
import { BybitWsOptions } from "config";
import { BybitInstruments } from "./api";
import { trade } from "./trading";

export function prepareOrder(symbol: string, options: {
  rawPrice?: number,
  rawQty?: number,
  tp?: boolean,
  sl?: boolean
}) {
  const instrument = BybitInstruments[symbol];

  const { basePrecision, tickSize, quotePrecision } = instrument;

  let price = 0;
  let slTrigger = 0;
  let tpTrigger = 0
  let qty = 0;

  console.log(options)
  if (options.rawPrice) {

    price = adjustBybitValue(options.rawPrice, quotePrecision, "floor");
    price = adjustBybitValue(options.rawPrice, tickSize, "floor");


    if (options.sl) {

      slTrigger = price + (2 * tickSize)
      slTrigger = adjustBybitValue(slTrigger, tickSize, "round");
    }

    if (options.tp) {
      tpTrigger = price - (2 * tickSize)
      tpTrigger = adjustBybitValue(tpTrigger, tickSize, "round");
    }

  }


  if (options.rawQty)
    qty = adjustBybitValue(options.rawQty, basePrecision, "floor");



  //todo // enforce notional
  // const notional = price * qty;
  // if (notional < minOrderAmt) {
  //   // bump qty up to minimum notional
  //   qty = floorToStep(minOrderAmt / price, qtyStep);
  // }

  return { price, qty, slTrigger, tpTrigger };
}

// let retryCount = 0
const order = {
  placeMarketOrder: async function (params: { key: string, qty: number }) {
    const { symbol } = getKeySections(params.key)
    const { qty } = prepareOrder(symbol, { rawQty: params.qty })
    try {
      const order = await new RestClientV5(BybitWsOptions).submitOrder({
        category: "spot",
        orderType: 'Market',
        symbol,
        side: "Buy",
        qty: qty.toString(),
        orderLinkId: KeyToLinkId(params.key, "buy"),
        // triggerDirection: 1,
        timeInForce: "IOC",
        // price: params.closePrice.toString()
        // orderFilter: "StopOrder",
        // triggerPrice: price.toString()
      })
      console.log("🚀 ~ placeOrder ~ order:", order)
      if (!order.result?.orderId)
        throw new Error(JSON.stringify(order))

      return order.result.orderId
    } catch (error) {
      console.error("🚀 ~ placeMarketOrder:", error)
      traderBoy(`error placeMarketOrder: ${error?.retMsg || error?.message.toString()}`)
      trade(params.key).Kill({
        exitReason: `
        error place Order ${error?.retMsg || error?.message.toString()}
        ${params.key}
        ${params.qty}
        ` })
      return null
      // process.exit(1)
    }
  },
  placeTakeProfit: async function (params: { key: string, orderLinkId: string, quantity: number, triggerPrice: number }) {
    try {
      const { symbol } = getKeySections(params.key)


      const { price, qty, tpTrigger } = prepareOrder(symbol, { rawPrice: params.triggerPrice, rawQty: params.quantity, tp: true })

      //  await new RestClientV5(BybitWsOptions).submitOrder({
      //   category: "spot",
      //   symbol,
      //   orderType: 'Market',
      //   side: "Sell",
      //   orderFilter: "StopOrder",
      //   qty: qty.toString(),
      //   triggerPrice: price.toString(),
      //   triggerDirection: 1,
      //   orderLinkId: params.orderLinkId,
      //   // timeInForce: "GTC"
      // })
      const order = await new RestClientV5(BybitWsOptions).submitOrder({
        category: "spot",
        symbol,
        side: "Sell",
        orderType: "Limit",
        orderFilter: "StopOrder",

        qty: qty.toString(),

        // Trigger
        triggerPrice: tpTrigger.toString(),
        triggerDirection: 1,

        // Execution
        price: price.toString(),

        timeInForce: "GTC",
        orderLinkId: params.orderLinkId,
      });
      console.info("🚀 ~ submit sell Order placeTakeProfit ~ order:", order)
      if (!order.result?.orderId) throw new Error(JSON.stringify(order))
      return order.result.orderId

    } catch (error) {
      console.error('Error placeTakeProfit:', error);
      await traderBoy(`error: placeTakeProfit:  ${error?.retMsg || error?.message},, ${params.key}`)
    }
  },
  PlaceLimitBuyOrder: async function (params: { key: string, qty: number, Price: number, orderLinkId: string }) {
    console.log("params.qty", params.qty)
    console.log("params.price", params.Price)
    const { symbol } = getKeySections(params.key)

    try {

      const { price, qty, } = prepareOrder(symbol, {
        rawPrice: params.Price,
        rawQty: params.qty / params.Price,
        sl: true
      })
      console.log("🚀 ~ price:", price)
      console.log("🚀 ~ qty:", qty)


      const order = await new RestClientV5(BybitWsOptions).submitOrder({
        category: "spot",
        symbol,
        side: "Buy",
        orderType: "Limit",
        qty: qty.toString(),
        price: price.toString(),
        orderLinkId: params.orderLinkId,
        // timeInForce: "FOK"

      });
      console.log("🚀 ~ order:", order)
      if (!order.result?.orderId) throw new Error(JSON.stringify(order))
      return order.result.orderId

    } catch (error) {
      traderBoy(`error: limit buy:  ${error?.retMsg || error?.message} ${params.key}`)
    }
  },
  PlaceLimitSellOrder: async function (params: { key: string, qty: number, Price: number, orderLinkId: string }) {
    const { symbol } = getKeySections(params.key)


    const { price, qty, } = prepareOrder(symbol, {
      rawPrice: params.Price,
      rawQty: params.qty/*  / params.Price */,
      tp: true
    })

    try {

      const order = await new RestClientV5(BybitWsOptions).submitOrder({
        category: "spot",
        symbol,
        side: "Sell",
        orderType: "Limit",
        qty: qty.toString(),
        price: price.toString(),
        orderLinkId: params.orderLinkId,

      });
      console.log("🚀 ~ order PlaceLimitSellOrder:", order)
      if (!order.result?.orderId) throw new Error(JSON.stringify(order))
      return order.result.orderId

    } catch (error) {
      traderBoy(`error:
         limit sell bybit:
           ${error?.retMsg || error?.message} qty:${qty} price:${price} Qqty:${params.qty} ,Qprice:${params.Price}
        marketSell order will be placed !!!
           `)
      // if (!retryCount) {
      //   retryCount++
      //   order.PlaceLimitSellOrder(params)
      // } else retryCount = 0
      await order.exit(params)
    }
  },
  placeStopLoss: async function (params: { key: string, quantity: number, orderLinkId: string, triggerPrice: number }) {
    try {
      const { symbol } = getKeySections(params.key)

      const { price, qty, slTrigger } = prepareOrder(symbol, {
        rawPrice: params.triggerPrice,
        rawQty: params.quantity,
        sl: true
      })

      // const order = await new RestClientV5(BybitWsOptions).submitOrder({
      //   category: "spot",
      //   symbol,
      //   orderType: 'Market',
      //   side: "Sell",
      //   orderFilter: "StopOrder",
      //   qty: qty.toString(),
      //   triggerPrice: price.toString(),
      //
      //   triggerDirection: 2,
      //   // timeInForce: "GTC"
      // }) orderLinkId: params.orderLinkId,
      const order = await new RestClientV5(BybitWsOptions).submitOrder({
        category: "spot",
        symbol,
        side: "Sell",
        orderType: "Limit",
        orderFilter: "StopOrder",

        qty: qty.toString(),

        // Trigger
        triggerPrice: slTrigger.toString(),   // e.g. 0.950
        triggerDirection: 2,                  // price falls to trigger

        // Execution
        price: price.toString(),            // e.g. 0.948 (<= trigger)

        timeInForce: "GTC",
        orderLinkId: params.orderLinkId,
      });
      console.info(`place sl order: ${JSON.stringify(order)},, ${params.key}`);
      if (!order.result?.orderId) throw new Error(JSON.stringify(order))
      return order.result.orderId

    } catch (error) {
      console.error(`place sl error: ${error}`);
      await traderBoy(`error: placeStopLoss,  ${error?.retMsg || error?.message}, ${params.key}}`)
    }
  },
  amendOrder: async function (params: { key: string, newPrice: number, orderLinkId: string }) {
    try {
      const { symbol } = getKeySections(params.key)

      const { price: newSL } = prepareOrder(symbol, { rawPrice: params.newPrice, tp: true })
      const order = await new RestClientV5(BybitWsOptions).amendOrder({
        category: "spot",
        symbol,
        orderLinkId: params.orderLinkId,
        triggerPrice: newSL.toString(),
      })
      console.info(`amend order bybit: ${JSON.stringify(order)}`);
      if (!order.result?.orderId) throw new Error(JSON.stringify(order))

      return order.result.orderId
    } catch (error) {
      traderBoy(`error amendOrder bybit:   ${error?.retMsg || error?.message}`)
    }
  },
  cancelOrder: async function (params: { key: string, OrderLinkId: string }) {
    if (!params.OrderLinkId) return null
    try {
      const { symbol } = getKeySections(params.key)


      const Orders = await new RestClientV5(BybitWsOptions).getActiveOrders({
        category: "spot",
        symbol,
        orderLinkId: params.OrderLinkId,
      })
      console.log("🚀 ~ Orders:", Orders.result.list)
      if (!Orders.result.list?.length) return
      // if (ActiveOrders.result.list[0].orderStatus === "PartiallyFilled")
      //   traderBoy('PartiallyFilled: ' + params.key)
      // if (ActiveOrders.result.list[0]["orderStatus"] !== "Untriggered") return


      const activeStatuses = [
        "New",
        "PartiallyFilled",
        "Untriggered",
      ];

      const myorder = Orders.result.list.find(
        (o) => o.orderLinkId === params.OrderLinkId
      );

      if (myorder && activeStatuses.includes(myorder.orderStatus)) {
        // Order may still be cancellable

        const order = await new RestClientV5(BybitWsOptions).cancelOrder({
          category: "spot",
          symbol,
          orderLinkId: params.OrderLinkId,
          orderFilter: "StopOrder",
        })
        console.info(`cancel order: ${JSON.stringify(order)}`);
        if (!order.result?.orderId) throw new Error(JSON.stringify(order))
        return order.result.orderId
      }

    } catch (error) {
      traderBoy(`error cancel order: ${error?.retMsg}`)
    }
  },
  exit: async function (params: { key: string, qty: number }) {
    console.log(`exit trade ${params.key}`)
    const { symbol } = getKeySections(params.key)


    try {
      const { qty } = prepareOrder(symbol, { rawQty: params.qty })

      const order = await new RestClientV5(BybitWsOptions).submitOrder({
        category: "spot",
        symbol: symbol,
        side: "Sell",
        orderType: "Market",
        // price: price.toString(),
        orderLinkId: KeyToLinkId(params.key, "sell"),
        // timeInForce: "GTC",
        qty: qty.toString(),
      })
      console.info(`exit order: ${JSON.stringify(order)}`);
      if (!order.result?.orderId) throw new Error(JSON.stringify(order))

      return order.result.orderId

    } catch (error) {
      traderBoy(`error exit: ${params.key} ${JSON.stringify(error)}, ${params.key}`)
      return null
    }
  }
}


export default order