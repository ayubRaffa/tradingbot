import { traderBoy } from "alerts/telegram";
import { getSymbol } from "utils";
import { instruments } from "binance/api";
import { trade } from "./risk-manager";
// import { WebsocketClient, MainClient } from 'binance';
import Binance from 'node-binance-api';
import { BinanceWsOptions } from "config";

function precisionFromStep(step: string): number {
  return step.indexOf('.') === -1
    ? 0
    : step.replace(/0+$/, '').split('.')[1].length;
}


function floorToStep(value: number, step: number): number {
  if (step === 0) return value;

  const stepped = Math.floor(value / step) * step;

  // fix floating point noise
  const decimals = step.toString().includes('.')
    ? step.toString().split('.')[1].length
    : 0;

  return Number(stepped.toFixed(decimals));
}


export function prepareOrder(symbol: string, rawPrice: number, rawQty: number) {
  const instrument = instruments[symbol];

  const { tickSize, stepSize } = instrument;
  console.log("🚀 ~ prepareOrder ~ tickSize:", tickSize)
  console.log("🚀 ~ prepareOrder ~ stepSize:", stepSize)
  const pricePrecision = precisionFromStep(tickSize.toString());
  console.log("🚀 ~ prepareOrder ~ pricePrecision:", pricePrecision)
  const qtyPrecision = precisionFromStep(stepSize.toString());
  console.log("🚀 ~ prepareOrder ~ qtyPrecision:", qtyPrecision)

  let price = rawPrice;
  if (rawPrice) {
    price = floorToStep(price, pricePrecision);
  }

  if (!rawQty) return { price };

  // align qty
  let qty = rawQty;
  qty = floorToStep(qty, stepSize);

  //todo // enforce notional
  // const notional = price * qty;
  // if (notional < minOrderAmt) {
  //   // bump qty up to minimum notional
  //   qty = floorToStep(minOrderAmt / price, qtyStep);
  // }

  return { price, qty };
}
// category: "spot",
// orderType: 'Market',
// symbol,
// side: "Buy",
// qty: qty.toString(),
// orderLinkId: `${params.key}.buy.${(Date.now() / 1_000).toFixed(0)}`,
// // triggerDirection: 1,
// timeInForce: "IOC",
// // price: params.closePrice.toString()
// // orderFilter: "StopOrder",
// // triggerPrice: price.toString()
// side: "BUY",
// symbol,
// type: "MARKET",
// quoteOrderQty: qty,
// newClientOrderId: `${params.key}.buy.${(Date.now() / 1_000).toFixed(0)}`,
// timeInForce: "IOC",
export default {
  placeMarketOrder: async function (params: { key: string, qty: number }) {
    const symbol = getSymbol(params.key)
    const { qty } = prepareOrder(symbol, 0, params.qty,)
    console.log("🚀 ~ qty:", qty)
    try {
      const order = await new Binance(BinanceWsOptions).order(
        "MARKET",
        "BUY",
        symbol,
        undefined,
        undefined,
        {
          quoteOrderQty: qty,
          newClientOrderId: `${params.key}.buy.${(Date.now() / 1_000).toFixed(0)}`.replace(
            /\./g, "_"),
          // timeInForce: "IOC",
        }
      )
      console.log("🚀 ~ placeOrder ~ order:", order)
      if (!order.orderId || order.status !== "FILLED")
        throw order

      return order
    } catch (error) {
      console.error("🚀 ~ placeMarketOrder:", error)
      traderBoy().send(`error placeMarketOrder: ${error}`)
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
  placeTakeProfit: async function (params: { key: string, orderLinkId: string, quantity: number, triggerPrice: number }) {
    try {
      const symbol = getSymbol(params.key)

      const { price, qty } = prepareOrder(symbol, params.triggerPrice, params.quantity)
      console.log("🚀 ~ params.quantity:", params.quantity)
      console.log("🚀 ~ qty:", qty)

      const order = await new Binance(BinanceWsOptions).order(
        "TAKE_PROFIT",
        "SELL",
        symbol,
        qty,
        undefined,
        {
          stopPrice: price,
          newClientOrderId: params.orderLinkId.replace(
            /\./g, "_"),
        }
      )
      console.info("🚀 ~ submit sell Order placeTakeProfit ~ order:", order)
      if (!order?.orderId) throw order
      return order.orderId

    } catch (error) {
      console.error('Error placeTakeProfit:', error);
      await traderBoy().send(`error: placeTakeProfit:  ${error.retMsg}`)
    }
  },
  placeOCO: async function (params: { key: string, orderLinkId_Tp: string, orderLinkId_Sl: string, quantity: number, triggerPrice: number, tpPrice: number, slPrice: number }) {
    try {
      const symbol = getSymbol(params.key)

      const { price, qty } = prepareOrder(symbol, params.triggerPrice, params.quantity)
      const { price: tp } = prepareOrder(symbol, params.tpPrice, 0)
      console.log("🚀 ~ tp:", tp)
      const { price: sl } = prepareOrder(symbol, params.slPrice, 0)
      console.log("🚀 ~ sl:", sl)
      console.log("🚀 ~ params.quantity:", params.quantity)
      console.log("🚀 ~ qty:", qty)

      const order = await new Binance(BinanceWsOptions).order(
        "OCO",
        "SELL",
        symbol,
        qty,
        undefined,
        {
          // TAKE PROFIT (limit)
          aboveType: "TAKE_PROFIT",
          aboveStopPrice: tp,
          aboveClientOrderId: params.orderLinkId_Tp.replace(
            /\./g, "_"),

          // STOP LOSS (stop-limit)
          belowType: "STOP_LOSS",
          belowStopPrice: sl,
          belowClientOrderId: params.orderLinkId_Sl.replace(
            /\./g, "_"),
        }
      )
      console.info("🚀 ~ submit sell Order oco ~ order:", order)
      if (!order?.orderListId) throw order
      return order.orderListId

    } catch (error) {
      console.error('Error placeTakeProfit:', error);
      await traderBoy().send(`error: placeTakeProfit:  ${error.retMsg}`)
    }
  },
  placeStopLoss: async function (params: { key: string, quantity: number, orderLinkId: string, triggerPrice: number }) {
    try {
      const symbol = getSymbol(params.key)
      const { price, qty } = prepareOrder(symbol, params.triggerPrice, params.quantity)

      const order = await new Binance(BinanceWsOptions).order(
        //@ts-expect-error nothing matters
        "STOP_LOSS",
        "SELL",
        symbol,
        qty,
        undefined,
        {
          stopPrice: price,
          newClientOrderId: params.orderLinkId.replace(
            /\./g, "_"),
        }
      )
      console.info(`place sl order: ${JSON.stringify(order)}`);
      if (!order?.orderId) throw order
      return order.orderId

    } catch (error) {
      console.error(`place sl error: ${error}`);
      await traderBoy().send(`error: placeStopLoss,  ${error.retMsg}}`)
    }
  },
  // amendOrder: async function (params: { key: string, nextSL: number }) {
  //   try {
  //     const symbol = getSymbol(params.key)
  //     const { price: newSL } = prepareOrder(symbol, params.nextSL, 0)
  //     const order = await new RestClientV5(BinanceWsOptions).amendOrder({
  //       category: "spot",
  //       symbol,
  //       orderLinkId: `${params.key}.sl`,
  //       triggerPrice: newSL.toString(),
  //     })
  //     console.info(`amend order order: ${JSON.stringify(order)}`);
  //     if (!order.result?.orderId) throw order

  //     return order.result.orderId
  //   } catch (error) {
  //     console.error(`amend order error: ${error}`);
  //     await traderBoy().send(`error amendOrder:   ${error.retMsg}`)
  //   }
  // },
  cancelOrder: async function (params: { key: string, sellOrderLinkId: string }) {
    if (!params.sellOrderLinkId) return null
    try {
      const symbol = getSymbol(params.key)
      const order = await new Binance(BinanceWsOptions).cancel(
        symbol,
        undefined,
        {
          origClientOrderId: params.sellOrderLinkId.replace(
            /\./g, "_"),
        }
      )
      console.info(`cancel order: ${JSON.stringify(order)}`);
      if (!order?.orderId) throw order
      return order.orderId
    } catch (error) {
      console.error(`cancel order error: ${error.retMsg}`);

    }
  },
  exit: async function (params: { key: string, qty: number }) {
    console.log(`exit trade ${params.key}`)
    const symbol = getSymbol(params.key)

    try {
      const { qty } = prepareOrder(symbol, 0, params.qty)

      const order = await new Binance(BinanceWsOptions).order(
        "MARKET",
        "SELL",
        symbol,
        qty,
        undefined,
        {
          newClientOrderId: `${params.key}.sell.${(Date.now() / 1_000).toFixed(0)}`.replace(
            /\./g, "_"),
          // timeInForce: "IOC",
        })
      console.log("exit order:", order);
      if (!order) throw order

      return order

    } catch (error) {
      console.error(`exit error: ${error}`);
      await traderBoy().send(`error exit: ${params.key} ${JSON.stringify(error)}`)
      return null
    }
  }
}

