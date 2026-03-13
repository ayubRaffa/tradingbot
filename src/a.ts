
import { BinanceWsOptions } from 'config';
// import Binance from 'node-binance-api';
import { WebsocketClient, MainClient, KlineInterval } from 'binance';
import { Spot } from '@binance/spot';
import { sleep } from 'utils';
export const restClient = new MainClient();

export function adjustValue(
  price: number,
  tick: number,
  Precision: number,
  mode: RoundMode = 'floor'
): string {
  const factor = price / tick;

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

  const adjustedPrice = adjustedFactor * tick;

  return adjustedPrice.toFixed(Precision);
}
function precisionFromStep(step: string): number {
  return step.indexOf('.') === -1
    ? 0
    : step.replace(/0+$/, '').split('.')[1].length;
}

export let BinanceInstruments: Record<string, {
  quotePrecision: number
  tickSize: number;
  stepSize: number;
  askMultiplierUp: number,
  askMultiplierDown: number
}>
type RoundMode = 'floor' | 'ceil' | 'round';

export function prepareOrder(symbol: string, options: {
  rawPrice?: number,
  secondRawPrice?: number,
  rawQty?: number,
  RoundMode?: RoundMode
}) {
  const instrument = BinanceInstruments[symbol];

  const { tickSize, stepSize, quotePrecision } = instrument ?? {};
  let price = 0
  let secondPrice = 0
  let qty = 0
  if (options.rawPrice) {
    // const pricePrecision = precisionFromStep(tickSize.toString());
    // console.log("🚀 ~ prepareOrder ~ quotePrecision:", quotePrecision)
    price = +adjustValue(options.rawPrice, tickSize, quotePrecision, options.RoundMode)
  }
  if (options.secondRawPrice) {
    // const pricePrecision = precisionFromStep(tickSize.toString());
    secondPrice = +adjustValue(options.secondRawPrice, tickSize, quotePrecision, options.RoundMode)
  }

  // console.log("🚀 ~ prepareOrder ~ options.rawQty:", options.rawQty)
  if (options.rawQty && stepSize) {
    const qtyPrecision = precisionFromStep(stepSize?.toString());
    qty = +adjustValue(options.rawQty, stepSize, qtyPrecision, options.RoundMode)

    // qty = floorToStep(qty, stepSize);
    // console.log("🚀 ~ prepareOrder ~ qty:", qty)
  }

  return { price, qty, secondPrice };
}
// const res = await new Binance(BinanceWsOptions).balance({ omitZeroBalances: true }) as Record<string, { available: string }>
// await loadBinanceCoinsInstruments()
// console.log(BinanceInstruments)
// const c = Object.entries(res).forEach(async ([symbol, e]) => {
//   const {
//     qty
//   } = prepareOrder(symbol + "USDT", { rawQty: +e.available })
//   try {
//     const order = await new Binance(BinanceWsOptions).order(
//       "MARKET",
//       "SELL",
//       symbol + "USDT",
//       qty,
//       undefined)
//     console.log("🚀 ~ order:", order)
//   } catch (error) {
//     console.log("🚀 ~ error:", error)

//   }
// })
// console.log("lksd.jf05000"

export async function loadBinanceCoinsInstruments() {
  try {
    const { symbols } = await restClient.getExchangeInfo()


    BinanceInstruments = {}
    symbols.map((e) => {
      BinanceInstruments[e.symbol] = {
        quotePrecision: e.quotePrecision,
        //@ts-expect-error filterType
        askMultiplierUp: +e.filters.find((e) => e.filterType === "PERCENT_PRICE_BY_SIDE").askMultiplierUp,
        //@ts-expect-error filterType
        askMultiplierDown: + e.filters.find((e) => e.filterType === "PERCENT_PRICE_BY_SIDE").askMultiplierDown,
        stepSize: +e.filters.find((e) => e.filterType === "LOT_SIZE").stepSize,
        tickSize: +e.filters.find((e) => e.filterType === "PRICE_FILTER").tickSize,
      }
    })
  } catch (error) {
    console.log("🚀 ~ loadCoinsInstruments ~ error:", error)
  }
}





const client = new Spot({
  configurationWebsocketAPI: {
    apiKey: "1h69oT0JpYYJ3RsWHDMvTMNUWEEiZNfsxgWI7bnI2CA0gOeZmWk1ghFYHf28mIht",
    apiSecret: "J49X7VwdNTumrJVHeyVx2hmku4C0ibBPR7qtzi5jMe2PllMlIMQ8mpVOGhX5zJn6",
    wsURL: "wss://demo-ws-api.binance.com/ws-api/v3",
    // autoSessionReLogon: true,

    //     privateKey: `-----BEGIN PRIVATE KEY-----
    // MC4CAQAwBQYDK2VwBCIEIJxPzRZ77qNeQiVILryZJwADO3ecVbQAYvH3TirdN5/P
    // -----END PRIVATE KEY-----
    //       `
  }
});
let connection;

// const originalLog = console.log;

// console.log = (...args: any[]) => {
//   if (args[0]?.toString().includes("spot")) return;
//   originalLog(...args);
// };
export async function subscribeWithSignature() {
  if (connection) return

  try {
    connection = await client.websocketAPI.connect();

    // await connection.sessionLogon();
    const { stream } = await connection.userDataStreamSubscribeSignature();

    stream.on("message", async (msg) => {
      console.log("🚀 ~ subscribeWithSignature ~ msg:", msg)
      if (msg.e === "eventStreamTerminated") {
        await connection.disconnect()
        connection = null
        subscribeWithSignature()
        // setTimeout(, 500);
      }
      const event = msg?.e;

      switch (event) {
        case "balanceUpdate":
          console.log(msg);
          break;
        case "outboundAccountPosition":
          console.log(msg);
          break;
        default:
          console.log(msg);
      }
    });
  } catch (error) {
    console.log("🚀 ~ subscribeWithSignature ~ error:", error)
    await connection.disconnect()
    connection = null
    setTimeout(subscribeWithSignature, 1500);

  }


}
subscribeWithSignature()
