import { WebsocketClient } from "bybit-api";
import { BOT_CONFIG } from "tradingbot_kline/config";
import logger from "tradingbot_kline/logger";
import { executionTopic, orderTopic, Strategies, tickersTopic, walletTopic } from "./types";
import {
  AvailableBalance,
  computeSteppedSL,

  loadStrategyConfigurations,
  strategy_conf,
  trade,
  tradedInstrument,
} from "./risk-manager";
import { getKey } from "../utils";
import { traderBoy } from "tradingbot_kline/alerts/telegram";
import orders from "./orders";
import { coinsMap } from "tradingbot_kline/candles_Process";
import { WsOptions } from "./config";
import { getMaxPositionSize } from "tradingbot_kline/indicators";

let extraTime = 0;

export const PrivateWsClient = new WebsocketClient(WsOptions)

PrivateWsClient.on("update", async (res) => {
  if (res.topic === "wallet")
    AvailableBalance(+(res as walletTopic).data[0].totalAvailableBalance);

  if (res.topic === "execution") {
    const { symbol, side, orderId, execPrice, execFee, execQty } = (
      res as executionTopic
    ).data[0];
    if (side === "Buy") {
      if (!tradedInstrument) {
        trade.create(symbol, +execPrice)
      }
      trade.update(symbol, {
        orderId,
        triggerPrice: +execPrice,
        orderStatus: "Filled",
        // usdtValue: +execValue,
        sellingQty: +execQty - +execFee,
      });
    }
  }
  if (res.topic === "order") {
    const { symbol, orderStatus, side, cumExecValue, avgPrice } = (res as orderTopic).data[0];
    if (side === "Sell" && orderStatus === "Filled") {
      trade.Kill(symbol, { sellValue: +cumExecValue, price: +avgPrice });
    }
  }
})
  .subscribe(["order", "wallet", "execution"], "v5Private");


export async function handleTickers(res: tickersTopic) {
  const tickerData = Array.isArray(res.data) ? res.data[0] : res.data;
  if (!tickerData || !tickerData.symbol) return;

  const { symbol, lastPrice } = tickerData;

  if (!tradedInstrument) {
    logger.warn("symbol not stored");
    return;
    // process.exit(1)
  }

  const { entryPosition,
    strategy,
    triggerPrice,
    orderStatus,
    sellingQty,
    slId, symbol:
    investedS,
    brokeEven,
    timedOut,
    highestPrice
  } = tradedInstrument;

  if (investedS !== symbol) {
    traderBoy().send(`investedS!==symbol ${investedS}!==${symbol}`)
    return
  }

  if (!orderStatus) return;



  if (orderStatus === "Unfilled") {
    if (lastPrice >= entryPosition.entry) {
      const { accumulatedAsksSizes } = await getMaxPositionSize(symbol, lastPrice, entryPosition.xPercent / 8)

      const qty = Math.min(accumulatedAsksSizes * lastPrice, entryPosition.size);
      if (qty < 5)
        return trade.Kill(symbol, { exitReason: "low liquidity" })

      // traderBoy().send(`
      //     accumulatedAsksSizes: ${accumulatedAsksSizes * lastPrice} usdt
      //     lastPrice: ${lastPrice}
      //    `);

      trade.update(symbol, {
        orderStatus: "Waiting",
        entryPosition: {
          ...entryPosition,
          size: qty
        }
      });
      const orderId = await orders.placeMarketOrder({
        symbol,
        qty,
      });

      if (!orderId) {
        return trade.Kill(symbol, { exitReason: "placeMarketOrder error" })
      }
    }

    return;
  }

  if (orderStatus === "Filled") {
    traderBoy().send(`executeTrade ${symbol} at ${triggerPrice} sl at ${entryPosition.LastSL}, ${strategy}`)

    const [stopLostId] = await Promise.all([
      orders.placeStopLoss({
        symbol,
        quantity: sellingQty,
        triggerPrice: entryPosition.LastSL,
      }),
      // orders.placeTakeProfit({
      //   symbol,
      //   quantity: sellingQty,
      //   triggerPrice: entryPosition.Tp
      // })
    ]);
    trade.update(symbol, {
      slId: stopLostId,
      // tpId: TakeProfitId,
      orderStatus: "Untriggered",
    });
    // CancelInvestment(symbol)
  }

  if (orderStatus === "Untriggered") {
    const history = coinsMap.get(getKey(symbol));
    const { indicators: { atr }, kline: { close } } = history[history.length - 1];
    if (lastPrice >= close * (1 + atr / close * 3)) {
      trade.update(symbol, {
        orderStatus: "idle",
        exitReason: `exit do to spike surge higher than ${atr / close * 3 * 100}%: ${symbol}`
      })
      orders.exit({
        symbol,
        qty: sellingQty,
      });
    }
    //set stp lss
    // update sl if stop lost change
    const nextSL = computeSteppedSL(triggerPrice, +lastPrice, entryPosition.xPercent)
    if (nextSL > entryPosition.LastSL * (1.001)) {
      //todo await amendOrder
      trade.update(symbol, {
        entryPosition: {
          ...entryPosition,
          LastSL: nextSL,
        },
        orderStatus,
      })
      orders.amendOrder({
        symbol,
        sellOrderId: slId,
        nextSL
      })


      if (!brokeEven && nextSL >= triggerPrice) {
        trade.update(symbol, {
          brokeEven: true,
          orderStatus,
        })
        traderBoy().send(`brokeEven: ${symbol}`);
      }
    }


    if (brokeEven) {
      if (highestPrice > lastPrice * (1 + entryPosition.xPercent / 100 / 3)) { // halve the xPercent if brokeEven
        trade.update(symbol, {
          orderStatus: "idle",
          exitReason: `trailing stop exit (brokeEven): highestPrice ${highestPrice} lastPrice:${lastPrice} x:${entryPosition.xPercent}`
        })
        orders.exit({
          symbol,
          qty: sellingQty
        })
      } else if (lastPrice > (highestPrice || 0)) trade.update(symbol, { highestPrice: lastPrice })
    }
    else {
      if (highestPrice > lastPrice * (1 + (entryPosition.xPercent / 100))) { // xPercent if not broke even yet
        trade.update(symbol, {
          orderStatus: "idle",
          exitReason: `trailing stop exit: highestPrice ${highestPrice} lastPrice:${lastPrice} x:${entryPosition.xPercent}`
        })
        orders.exit({
          symbol,
          qty: sellingQty
        })
      } else if (lastPrice > (highestPrice || 0)) trade.update(symbol, { highestPrice: lastPrice })
    }

    //seize profit
    if (
      !timedOut &&
      entryPosition.ts + strategy_conf.MAX_POSITION_HOLD - 2_500 + extraTime <
      Date.now()
    ) {
      // passed nH after entry
      const key = getKey(symbol);

      const candlesHistory = coinsMap.get(key);
      const isLowerHigh = candlesHistory.filter((c) => c.kline.close > lastPrice);
      if (isLowerHigh.length < 1) {
        trade.update(symbol, {
          timedOut: true,
          orderStatus
        })
      } else {
        extraTime += 1000 * 60 * +BOT_CONFIG.KLINE_INTERVAL * 2;
      }
    }
    return;
  }
}

export async function ExecuteTrade(
  symbol: string,
  strategy: Strategies["name"],
) {

  if (
    tradedInstrument /* investedSymbols.has(symbol) || investedSymbols.values().next()?.value?.orderStatus === "Unfilled" */
  ) {
    const { timedOut, sellingQty, symbol: investedSymbol } = tradedInstrument

    if (!timedOut) return

    await Promise.all([
      orders.exit({
        symbol: investedSymbol,
        qty: sellingQty,
      }),
      trade.Kill(investedSymbol, { exitReason: `symbol timedOut ${investedSymbol},` })
    ])
  }


  loadStrategyConfigurations(strategy);

  trade.create(symbol)



}

export async function ExitTrade(symbol: string) {
  traderBoy().send(`exit d t red heiken candle detected, ${symbol}`);
  await Promise.all([
    orders.exit({
      symbol,
      qty: tradedInstrument.sellingQty,
    }),
    // CancelInvestment(symbol)
  ])
}




