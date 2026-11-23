import { traderBoy } from "alerts/telegram";
import { adjustValue, getKeySections, KeyToLinkId, precisionFromStep } from "utils";
// import { WebsocketClient, MainClient } from 'binance';
import Binance from 'node-binance-api';
import { BinanceWsOptions } from "config";
import { BinanceInstruments } from "./api";
import { trade } from "./trading";



export function prepareOrder(symbol: string, options: {
  rawPrice?: number,
  SlRawPrice?: number,
  tpRawPrice?: number,
  rawQty?: number,
}) {
  const instrument = BinanceInstruments[symbol];

  const { tickSize, stepSize, quotePrecision } = instrument;
  let price = 0
  let slPrice = 0
  let tpPrice = 0
  let qty = 0

  if (options.rawPrice) {
    price = +adjustValue(options.rawPrice, tickSize, quotePrecision, "ceil")
  }
  if (options.SlRawPrice) {
    slPrice = options.SlRawPrice + (tickSize)
    slPrice = +adjustValue(options.SlRawPrice, tickSize, quotePrecision, "round")
    console.log("🚀 ~ prepareOrder ~ slPrice:", slPrice)
  }
  if (options.tpRawPrice) {
    tpPrice = options.tpRawPrice - (tickSize)
    tpPrice = +adjustValue(options.tpRawPrice, tickSize, quotePrecision, "round")
    console.log("🚀 ~ prepareOrder ~ tpPrice:", tpPrice)
  }

  if (options.rawQty) {
    const qtyPrecision = precisionFromStep(stepSize.toString());
    qty = +adjustValue(options.rawQty, stepSize, qtyPrecision)
  }

  return { price, qty, tpPrice, slPrice };
}

const order = {
  placeMarketOrder: async function (params: { key: string, qty: number }) {
    const { symbol } = getKeySections(params.key)

    const { qty: quoteOrderQty } = prepareOrder(symbol, { rawQty: params.qty })
    // console.log("🚀 ~ quoteOrderQty:", quoteOrderQty)
    try {
      const order = await new Binance(BinanceWsOptions).order(
        "MARKET",
        "BUY",
        symbol,
        undefined,
        undefined,
        {
          quoteOrderQty: quoteOrderQty,
          newClientOrderId: KeyToLinkId(params.key, "buy"),
          // timeInForce: "IOC",
        }
      )
      if (!order.orderId || order.status !== "FILLED")
        throw new Error(JSON.stringify(order))

      return order
    } catch (error) {
      // console.error("🚀 ~ placeMarketOrder:", error)
      traderBoy(`error placeMarketOrder: ${error} , ${params.key}`)
      trade(params.key).Kill({
        exitReason: `
        error place Order ${JSON.stringify(error)}
        ${params.key}
        ${params.qty}
        ` })
      return null
      // process.exit(1)
    }
  },
  placeLimitBuyOrder: async function (params: { key: string, qty: number, price: number, clientOrderId: string }) {
    const { symbol } = getKeySections(params.key)

    const rawQty = params.qty / params.price
    const { qty, slPrice } = prepareOrder(symbol, {
      rawQty,
      SlRawPrice: params.price
    })
    try {
      const order = await new Binance(BinanceWsOptions).order(
        "LIMIT",
        "BUY",
        symbol,
        qty,
        slPrice,
        {
          newClientOrderId: params.clientOrderId,
          // timeInForce: "IOC",
        }
      )
      console.log("🚀 ~ order:", order)
      if (!order.orderId /* || (order.status !== "FILLED" && order.status !== "NEW") */)
        throw new Error(JSON.stringify(order))

      return order
    } catch (error) {
      trade(params.key).Kill({
        exitReason: `
        error bn place limit buy Order ${(error?.message)}
        ${params.key}
      Rqty  ${params.qty} qty ${qty}
      Rprice ${params.price} slprice ${slPrice}
      clientOrderId: ${params.clientOrderId}
        ` })
      return null
    }
  },
  placeOCO: async function (params: { listClientOrderId: string, key: string, quantity: number, tpPrice: number, slPrice: number }) {
    const { symbol } = getKeySections(params.key)


    const { slPrice, qty, tpPrice } = prepareOrder(symbol, {
      // rawPrice: params.slPrice,
      SlRawPrice: params.slPrice,
      tpRawPrice: params.tpPrice,
      rawQty: params.quantity
      // RoundMode: "ceil"
    })



    try {

      const order = await new Binance(BinanceWsOptions).order(
        "OCO",
        "SELL",
        symbol,
        qty,
        undefined,
        {
          // TAKE PROFIT (limit)
          aboveType: "TAKE_PROFIT_LIMIT",
          aboveStopPrice: tpPrice,
          abovePrice: tpPrice,
          // aboveClientOrderId: params.orderLinkId_Tp.replace(
          //   /\./g, "_"),
          aboveTimeInForce: "GTC",

          // STOP LOSS (stop-limit)
          belowType: "STOP_LOSS_LIMIT",
          belowStopPrice: slPrice,
          belowPrice: slPrice,
          // stopLimitPrice: slPrice,
          // belowClientOrderId: params.orderLinkId_Sl.replace(
          //   /\./g, "_"),

          listClientOrderId: params.listClientOrderId,
          belowTimeInForce: "GTC"
        }
      )
      return order.orderListId

    } catch (error) {
      console.error('Error oco:', error);
      // trade(params.key).Kill({
      //   exitTrade: true,
      //   exitReason: `
      //         error place Order ${error?.message}
      //         ${params.key}
      //         ` })
      traderBoy(`error: oco:${error?.message}  ${params.key}, tp ${tpPrice}, sl:${slPrice}, qty${qty}`)
      return null
    }
  },
  placeTakeProfit: async function (params: { key: string, orderLinkId: string, quantity: number, triggerPrice: number }) {
    try {
      const { symbol } = getKeySections(params.key)


      const { price, qty } = prepareOrder(symbol, {
        rawPrice: params.triggerPrice,
        rawQty: params.quantity,
        // tpRawPrice:params.triggerPrice
      })
      // console.log("🚀 ~ params.quantity:", params.quantity)
      // console.log("🚀 ~ qty:", qty)

      const order = await new Binance(BinanceWsOptions).order(
        "STOP",
        "SELL",
        symbol,
        qty,
        price,
        {

          stopPrice: price,
          newClientOrderId: params.orderLinkId,
        }
      )
      // console.info("🚀 ~ submit sell Order placeTakeProfit ~ order:", order)
      if (!order?.orderId) throw new Error(JSON.stringify(order))
      return order.orderId

    } catch (error) {
      console.error('Error placeTakeProfit:', error);
      await traderBoy(`error binance: placeTakeProfit:  ${JSON.stringify(error)},  , ${params.key}`)
    }
  },

  placeStopLoss: async function (params: { key: string, quantity: number, orderLinkId: string, triggerPrice: number }) {
    try {
      const { symbol } = getKeySections(params.key)

      const { price, qty } = prepareOrder(symbol, {
        rawPrice: params.triggerPrice,
        rawQty: params.quantity,
        // tpRawPrice:params.triggerPrice
      })
      const order = await new Binance(BinanceWsOptions).order(
        /*  @ts-expect-error  nothing matters */
        "STOP_LOSS_LIMIT",
        "SELL",
        symbol,
        qty,
        undefined,
        {
          stopPrice: price,
          newClientOrderId: params.orderLinkId,
        }
      )
      console.info(`place sl order: ${JSON.stringify(order)}`);
      if (!order?.orderId) throw new Error(JSON.stringify(order))
      return order.orderId

    } catch (error) {
      console.error(`place sl error: ${error}`);
      await traderBoy(`error: placeStopLoss,  ${error.retMsg}}`)
    }
  },
  cancelOrder: async function (params: { key: string, sellOrderLinkId: string }) {
    if (!params.sellOrderLinkId) return null
    try {
      const { symbol } = getKeySections(params.key)


      // const orderStatus = await new Binance(BinanceWsOptions).orderStatus(
      //   symbol,
      //   params.sellOrderLinkId,
      // )
      // console.log("🚀 ~ orderStatus:", orderStatus)

      // if (!orderStatus) return

      const order = await new Binance(BinanceWsOptions).cancel(
        symbol,
        undefined,
        {
          origClientOrderId: params.sellOrderLinkId,
        }
      )
      console.error(`cancel order: ${order}`);
      if (!order?.orderId) throw new Error(JSON.stringify(order))
      return order.orderId
    } catch (error) {
      console.error(`cancel order error: ${error} ${params.sellOrderLinkId} ${params.key}`);

    }
  },
  placeLimitSellOrder: async function (params: { key: string, qty: number, price: number, clientOrderId: string }) {
    const { symbol } = getKeySections(params.key)

    const { qty, tpPrice } = prepareOrder(symbol, {
      rawQty: params.qty,
      tpRawPrice: params.price,
    })
    console.log("🚀 ~ tpPrice:", tpPrice)
    console.log("🚀 ~ qty:", qty)
    // console.log("🚀 ~ quoteOrderQty:", quoteOrderQty)
    try {
      const order = await new Binance(BinanceWsOptions).order(
        "LIMIT",
        "SELL",
        symbol,
        qty,
        tpPrice,
        {
          // quoteOrderQty: quoteOrderQty,
          newClientOrderId: params.clientOrderId,
          // timeInForce: "IOC",
        }
      )
      console.log("🚀 ~sell order:", order)
      if (!order.orderId /* || (order.status !== "FILLED" && order.status !== "NEW") */)
        throw new Error(JSON.stringify(order))

      return order
    } catch (error) {
      // console.error("🚀 ~ placeMarketOrder:", error)
      order.exit({
        key: params.key,
        qty: params.qty,
      })
      trade(params.key).Kill({
        exitReason: `
        error bn sell limit Order ${JSON.stringify(error?.message)}
        ${params.key}
        Rqty ${params.qty} qty ${qty}
        Rprice ${params.price} tpPrice ${tpPrice}
        ` })
      return null
      // process.exit(1)
    }
  },
  exit: async function (params: { key: string, qty: number }) {
    // console.log(`exit trade ${params.key}`)
    const { symbol } = getKeySections(params.key)


    try {
      const { qty } = prepareOrder(symbol, {
        rawQty: params.qty,
      })

      const order = await new Binance(BinanceWsOptions).order(
        "MARKET",
        "SELL",
        symbol,
        qty,
        undefined,
        {
          newClientOrderId: KeyToLinkId(params.key, "sell"),
          // timeInForce: "IOC",
        })
      // console.log("exit order:", order);
      if (!order) throw new Error(JSON.stringify(order))

      return order

    } catch (error) {
      await traderBoy(`error exit: ${params.key} ${JSON.stringify(error)}, , ${params.key}`)
      return null
    }
  }
}

export default order

