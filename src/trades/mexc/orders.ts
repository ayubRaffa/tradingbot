
import * as Mexc from "mexc-api-sdk";

import { traderBoy } from "alerts/telegram";
import { adjustValue, getKeySections, KeyToLinkId, precisionFromStep } from "utils";
import { MexcWsOptions } from "config";
import { MexcClient, MexcInstruments } from "./api";
import { trade } from "./trading";


// -----------------------------------------------------------------------------
// MEXC CLIENT
// -----------------------------------------------------------------------------

// export const MexcClient = new Mexc.Spot(...MexcWsOptions);


// -----------------------------------------------------------------------------
// PREPARE ORDER
// -----------------------------------------------------------------------------

// export function prepareOrder(symbol: string, options: { rawPrice?: number; SlRawPrice?: number; tpRawPrice?: number; rawQty?: number; }) {
//   const instrument = MexcInstruments[symbol];

//   if (!instrument) {
//     throw new Error(`MEXC instrument not found: ${symbol}`);
//   } const { tickSize, stepSize, } = instrument;


//   const pricePrecision = precisionFromStep(tickSize.toString());
//   const qtyPrecision = precisionFromStep(stepSize.toString());

//   let price = 0; let slPrice = 0; let tpPrice = 0; let qty = 0;


//   if (options.rawPrice !== undefined) {
//     price = +adjustValue(options.rawPrice, tickSize, pricePrecision);

//   } if (options.SlRawPrice !== undefined) {
//     slPrice = +adjustValue(options.SlRawPrice, tickSize, pricePrecision, "floor");

//   } if (options.tpRawPrice !== undefined) {
//     tpPrice = +adjustValue(options.tpRawPrice, tickSize, pricePrecision, "floor");

//   } if (options.rawQty !== undefined) {
//     qty = +adjustValue(options.rawQty, stepSize, qtyPrecision, "floor");

//   } return { price, qty, tpPrice, slPrice, };
// }

export function prepareOrder(
  symbol: string,
  options: {
    rawPrice?: number;
    SlRawPrice?: number;
    tpRawPrice?: number;
    rawQty?: number;
  },
) {
  const instrument = MexcInstruments[symbol];

  if (!instrument) {
    throw new Error(`MEXC instrument not found: ${symbol}`);
  }

  const { tickSize, stepSize } = instrument;

  const pricePrecision = precisionFromStep(
    tickSize.toString(),
  );

  const qtyPrecision = precisionFromStep(
    stepSize.toString(),
  );

  let price = 0;
  let slPrice = 0;
  let tpPrice = 0;
  let qty = 0;

  // ------------------------------------------------------------
  // LIMIT PRICE
  //
  // Round to the nearest valid tick.
  // ------------------------------------------------------------
  if (options.rawPrice !== undefined) {
    price = +adjustValue(
      options.rawPrice,
      tickSize,
      pricePrecision,
      "ceil",
    );
  }

  // ------------------------------------------------------------
  // STOP LOSS
  //
  // Floor to the valid tick.
  // ------------------------------------------------------------
  if (options.SlRawPrice !== undefined) {
    slPrice = +adjustValue(
      options.SlRawPrice,
      tickSize,
      pricePrecision,
      "floor",
    );
  }

  // ------------------------------------------------------------
  // TAKE PROFIT
  //
  // Floor to the valid tick.
  // ------------------------------------------------------------
  if (options.tpRawPrice !== undefined) {
    tpPrice = +adjustValue(
      options.tpRawPrice,
      tickSize,
      pricePrecision,
      "floor",
    );
  }

  // ------------------------------------------------------------
  // QUANTITY
  //
  // Never round quantity UP accidentally.
  // Floor it to the allowed step.
  // ------------------------------------------------------------
  if (options.rawQty !== undefined) {
    qty = +adjustValue(
      options.rawQty,
      stepSize,
      qtyPrecision,
      "floor",
    );
  }

  return {
    price,
    qty,
    tpPrice,
    slPrice,
  };
}


// -----------------------------------------------------------------------------
// MARKET BUY
// -----------------------------------------------------------------------------

const order = {

  placeMarketOrder: async function (
    params: {
      key: string;
      qty: number;
    }
  ) {
    const { symbol } = getKeySections(params.key);

    const {
      qty: quoteOrderQty,
    } = prepareOrder(symbol, {
      rawQty: params.qty,
    });

    try {

      const order = await MexcClient.newOrder(
        symbol,
        "BUY",
        "MARKET",
        {
          quoteOrderQty,
          newClientOrderId: KeyToLinkId(params.key, "buy"),
          newOrderRespType: "FULL",
        }
      );

      if (!order?.orderId) {
        throw order;
      }

      if (
        order.status &&
        order.status !== "FILLED"
      ) {
        throw order;
      }

      return order;

    } catch (error) {

      await traderBoy(
        `error placeMarketOrder: ${JSON.stringify(error)}, ${params.key}`
      );

      trade(params.key).Kill({
        exitReason: `
error place Order
${JSON.stringify(error)}
${params.key}
${params.qty}
        `,
      });

      return null;
    }
  },


  // ---------------------------------------------------------------------------
  // LIMIT BUY
  // ---------------------------------------------------------------------------

  placeLimitBuyOrder: async function (
    params: {
      key: string;
      qty: number;
      price: number;
      clientOrderId: string;
    }
  ) {

    const { symbol } = getKeySections(params.key);

    // params.qty is quote/USDT amount
    // Convert quote amount -> base quantity
    const rawQty = params.qty / params.price;

    const {
      qty,
      price,
    } = prepareOrder(symbol, {
      rawQty,
      rawPrice: params.price,
    });

    console.log("MEXC price:", price);
    console.log("MEXC qty:", qty);

    try {

      const order = await MexcClient.newOrder(
        symbol,
        "BUY",
        "LIMIT",
        {
          quantity: qty,
          price,

          newClientOrderId:
            params.clientOrderId,

          timeInForce: "GTC",

          newOrderRespType: "FULL",
        }
      );

      console.log("MEXC order:", order);

      if (!order?.orderId) {
        throw order;
      }

      return order;

    } catch (error) {

      await traderBoy(
        `error mexc placeLimitBuyOrder: ${error?.message ?? JSON.stringify(error)}, ${params.key}`
      );

      trade(params.key).Kill({
        exitReason: `
    error mx place limit Order
    ${params.key}
    ${params.qty}
        `,
      });

      return null;
    }
  },

  placeLimitSellOrder: async function (
    params: {
      key: string;
      qty: number;
      price: number;
      clientOrderId: string;
    }
  ) {

    const { symbol } = getKeySections(params.key);

    // params.qty is quote/USDT amount
    // Convert quote amount -> base quantity
    const rawQty = params.qty / params.price;

    const {
      qty,
      price,
    } = prepareOrder(symbol, {
      rawQty,
      rawPrice: params.price,
    });

    console.log("MEXC price:", price);
    console.log("MEXC qty:", qty);

    try {

      const order = await MexcClient.newOrder(
        symbol,
        "SELL",
        "LIMIT",
        {
          quantity: qty,
          price,

          newClientOrderId:
            params.clientOrderId,

          // timeInForce: "GTC",

          newOrderRespType: "FULL",
        }
      );

      console.log("MEXC limit sell order:", order);

      if (!order?.orderId) {
        throw order;
      }

      return order;

    } catch (error) {

      await traderBoy(
        `error mexc placeLimitSellOrder: ${error?.message ?? JSON.stringify(error)}, ${params.key}`
      );
      order.exit({
        key: params.key,
        qty: params.qty,
      })
      trade(params.key).Kill({
        exitReason: `
    error mexc place limit Order
    ${params.key}
    ${params.qty}
        `,
      });

      return null;
    }
  },
  // ---------------------------------------------------------------------------
  // TAKE PROFIT
  // ---------------------------------------------------------------------------

  placeTakeProfit: async function (
    params: {
      key: string;
      orderLinkId: string;
      quantity: number;
      triggerPrice: number;
    }
  ) {

    try {

      const { symbol } = getKeySections(params.key);

      const {
        price,
        qty,
      } = prepareOrder(symbol, {
        rawPrice: params.triggerPrice,
        rawQty: params.quantity,
      });

      const order =
        await MexcClient.newOrder(
          symbol,
          "SELL",
          "TAKE_PROFIT_LIMIT",
          {
            quantity: qty,

            price,

            stopPrice: price,

            timeInForce: "GTC",

            newClientOrderId:
              params.orderLinkId.replace(/\./g, "_"),

            newOrderRespType: "ACK",
          }
        );

      if (!order?.orderId) {
        throw order;
      }

      return order.orderId;

    } catch (error) {

      console.error(
        "Error placeTakeProfit:",
        error
      );

      await traderBoy(
        `error MEXC: placeTakeProfit: ${JSON.stringify(error)
        }, ${params.key}`
      );
    }
  },


  // ---------------------------------------------------------------------------
  // STOP LOSS
  // ---------------------------------------------------------------------------

  placeStopLoss: async function (
    params: {
      key: string;
      quantity: number;
      orderLinkId: string;
      triggerPrice: number;
    }
  ) {

    try {

      const { symbol } = getKeySections(params.key);

      const {
        price,
        qty,
      } = prepareOrder(symbol, {
        rawPrice: params.triggerPrice,
        rawQty: params.quantity,
      });

      const order =
        await MexcClient.newOrder(
          symbol,
          "SELL",
          "STOP_LOSS_LIMIT",
          {
            quantity: qty,

            price,

            stopPrice: price,

            timeInForce: "GTC",

            newClientOrderId:
              params.orderLinkId.replace(/\./g, "_"),

            newOrderRespType: "ACK",
          }
        );

      console.info(
        `MEXC place SL order: ${JSON.stringify(order)}`
      );

      return order.orderId;

    } catch (error) {

      await traderBoy(
        `error: MEXC placeStopLoss, ${error?.msg
        }`
      );
    }
  },


  // ---------------------------------------------------------------------------
  // CANCEL ORDER
  // ---------------------------------------------------------------------------

  cancelOrder: async function (
    params: {
      key: string;
      sellOrderLinkId: string;
    }
  ) {

    if (!params.sellOrderLinkId) {
      return null;
    }

    try {

      const { symbol } =
        getKeySections(params.key);

      // First query the order
      const orderStatus =
        await MexcClient.queryOrder(
          symbol,
          {
            origClientOrderId:
              params.sellOrderLinkId.replace(/\./g, "_"),
          }
        );

      console.log(
        "MEXC orderStatus:",
        orderStatus
      );

      if (!orderStatus?.orderId)
        return null;

      if (orderStatus?.status === "FILLED")
        return null;

      // Cancel using order ID
      const order =
        await MexcClient.cancelOrder(
          symbol,
          {
            orderId: orderStatus.orderId,
          }
        );

      console.info(
        `MEXC cancel order: ${JSON.stringify(order)}`
      );

      return order?.orderId ?? null;

    } catch (error) {

      console.warn(
        `MEXC cancel order error: ${JSON.stringify(error)
        }`
      );

      return null;
    }
  },


  // ---------------------------------------------------------------------------
  // EXIT MARKET SELL
  // ---------------------------------------------------------------------------

  exit: async function (
    params: {
      key: string;
      qty: number;
    }
  ) {

    const { symbol } =
      getKeySections(params.key);

    try {

      console.log("🚀 ~ params.qty:", params.qty)
      const {
        qty,
      } = prepareOrder(symbol, {
        rawQty: params.qty,
      });
      console.log("🚀 ~ qty:", qty)

      const order =
        await MexcClient.newOrder(
          symbol,
          "SELL",
          "MARKET",
          {
            quantity: qty,

            newClientOrderId: KeyToLinkId(params.key, "sell"),

            newOrderRespType: "FULL",
          }
        );

      if (!order) {
        throw order;
      }

      return order;

    } catch (error) {

      console.error(
        `MEXC exit error: ${JSON.stringify(error)}`
      );

      await traderBoy(
        `error MEXC exit: ${params.key} ${JSON.stringify(error)
        }`
      );

      return null;
    }
  },
};

export default order