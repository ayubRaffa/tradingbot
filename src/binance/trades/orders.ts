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

export function adjustQuantity(
  qty: number,
  stepSize: number,
  quantityPrecision: number,
  mode: RoundMode = 'floor'
): string {
  const factor = qty / stepSize;

  let adjustedFactor: number;
  switch (mode) {
    case 'ceil':
      adjustedFactor = Math.ceil(factor);
      break;
    case 'round':
      adjustedFactor = Math.round(factor);
      break;
    default:
      adjustedFactor = Math.floor(factor);
  }

  const adjustedQty = adjustedFactor * stepSize;

  return adjustedQty.toFixed(quantityPrecision);
}

type RoundMode = 'floor' | 'ceil' | 'round';
export function adjustPrice(
  price: number,
  tickSize: number,
  pricePrecision: number,
  mode: RoundMode = 'floor'
): string {
  const factor = price / tickSize;

  let adjustedFactor: number;
  switch (mode) {
    case 'ceil':
      adjustedFactor = Math.ceil(factor);
      break;
    case 'round':
      adjustedFactor = Math.round(factor);
      break;
    default:
      adjustedFactor = Math.floor(factor);
  }

  const adjustedPrice = adjustedFactor * tickSize;

  return adjustedPrice.toFixed(pricePrecision);
}

export function prepareOrder(symbol: string, options: {
  rawPrice?: number,
  secondRawPrice?: number,
  rawQty?: number,
  RoundMode?: RoundMode
}) {
  const instrument = instruments[symbol];

  const { tickSize, stepSize, quotePrecision } = instrument;
  // console.log("🚀 ~ prepareOrder ~ tickSize:", tickSize)
  // console.log("🚀 ~ prepareOrder ~ stepSize:", stepSize)
  let price = 0
  let secondPrice = 0
  let qty = 0
  if (options.rawPrice) {
    // const pricePrecision = precisionFromStep(tickSize.toString());
    // console.log("🚀 ~ prepareOrder ~ quotePrecision:", quotePrecision)
    price = +adjustPrice(options.rawPrice, tickSize, quotePrecision, options.RoundMode)
  }
  if (options.secondRawPrice) {
    // const pricePrecision = precisionFromStep(tickSize.toString());
    secondPrice = +adjustPrice(options.secondRawPrice, tickSize, quotePrecision, options.RoundMode)
  }

  // console.log("🚀 ~ prepareOrder ~ options.rawQty:", options.rawQty)
  if (options.rawQty) {
    const qtyPrecision = precisionFromStep(stepSize.toString());
    qty = +adjustPrice(options.rawQty, stepSize, qtyPrecision, "floor")

    // qty = floorToStep(qty, stepSize);
    // console.log("🚀 ~ prepareOrder ~ qty:", qty)
  }

  return { price, qty, secondPrice };
}

export default {
  placeMarketOrder: async function (params: { key: string, qty: number }) {
    const symbol = getSymbol(params.key)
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
          newClientOrderId: `${params.key}.buy.${(Date.now() / 1_000).toFixed(0)}`.replace(
            /\./g, "_"),
          // timeInForce: "IOC",
        }
      )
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
  placeOCO: async function (params: { listClientOrderId: string, key: string, orderLinkId_Tp: string, orderLinkId_Sl: string, quantity: number, tpPrice: number, slPrice: number }) {
    const symbol = getSymbol(params.key)

    const { price: sl, qty, secondPrice: tp } = prepareOrder(symbol, {
      rawPrice: params.slPrice,
      rawQty: params.quantity,
      secondRawPrice: params.tpPrice,
      // RoundMode: "ceil"
    })
    // console.log("🚀 ~ qty:", qty)
    // console.log("🚀 ~ tp:", tp)
    // console.log("🚀 ~ sl:", sl)
    try {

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

          listClientOrderId: params.listClientOrderId.replace(
            /\./g, "_"),
        }
      )
      if (!order?.orderListId) throw order
      return order.orderListId

    } catch (error) {
      console.error('Error oco:', error);
      await traderBoy().send(`error: oco:  ${params.key}, tp ${tp}, sl:${sl}, sty${qty}`)
    }
  },
  /*  placeTakeProfit: async function (params: { key: string, orderLinkId: string, quantity: number, triggerPrice: number }) {
    try {
      const symbol = getSymbol(params.key)

      const { price, qty } = prepareOrder(symbol, params.triggerPrice, params.quantity)
      // console.log("🚀 ~ params.quantity:", params.quantity)
      // console.log("🚀 ~ qty:", qty)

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
  }, */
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
    // console.log(`exit trade ${params.key}`)
    const symbol = getSymbol(params.key)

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
          newClientOrderId: `${params.key}.sell.${(Date.now() / 1_000).toFixed(0)}`.replace(
            /\./g, "_"),
          // timeInForce: "IOC",
        })
      // console.log("exit order:", order);
      if (!order) throw order

      return order

    } catch (error) {
      console.error(`exit error: ${error}`);
      await traderBoy().send(`error exit: ${params.key} ${JSON.stringify(error)}`)
      return null
    }
  }
}

