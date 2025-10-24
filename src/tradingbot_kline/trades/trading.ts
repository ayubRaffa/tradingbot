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
    const { create, update } = trade(symbol)
    if (side === "Buy") {
      if (!tradedInstrument) {
        create(+execPrice)
      }
      update({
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
      trade(symbol).Kill({ sellValue: +cumExecValue, price: +avgPrice });
    }
  }
})
  .subscribe(["order", "wallet", "execution"], "v5Private");


export async function handleTickers(res: tickersTopic) {
  const tickerData = Array.isArray(res.data) ? res.data[0] : res.data;
  if (!tickerData || !tickerData.symbol) return;

  if (!tradedInstrument) return;

  const symbol = tickerData.symbol as string
  const lastPrice = +tickerData.lastPrice

  const { entryPosition,
    strategy,
    triggerPrice,
    orderStatus,
    sellingQty,
    slId,
    symbol: investedS,
    brokeEven,
    timedOut,
    highestPrice,

  } = tradedInstrument;

  if (investedS !== symbol) {
    traderBoy().send(`investedS!==symbol ${investedS}!==${symbol}`)
    return
  }

  if (!orderStatus) return;

  const { Kill, create, update } = trade(symbol)

  if (orderStatus === "Unfilled") {
    if (lastPrice >= entryPosition.entry) {
      const { accumulatedSizes } = await getMaxPositionSize(symbol, lastPrice, entryPosition.xPercent / 8, "toBuy")

      const qty = Math.min(accumulatedSizes * lastPrice, entryPosition.size);

      if (qty < strategy_conf.MIN_SIZE)
        return Kill({ exitReason: `low liquidity size:${entryPosition.size} accumulatedSizesValue:${accumulatedSizes * lastPrice} ${symbol} x ${entryPosition.xPercent}` })

      update({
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
        return Kill({ exitReason: "placeMarketOrder error" })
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
    update({
      slId: stopLostId,
      // tpId: TakeProfitId,
      orderStatus: "Untriggered",
    });
  }

  if (orderStatus === "Untriggered") {
    const history = coinsMap.get(getKey(symbol));
    const { indicators: { atr, ma }, kline: { close } } = history[history.length - 1];

    //set stp lss
    // update sl if stop lost change

    if (brokeEven) {
      // if (!tradedInstrument.note && highestPrice > lastPrice * (1 + entryPosition.xPercent / 100 / 4)) { // halve the xPercent if brokeEven
      //   update(symbol, {
      //     note: `trailing stop exit (brokeEven): lastPrice:${lastPrice}`
      //   })
      // } else if (lastPrice > (highestPrice || 0)) update(symbol, { highestPrice: lastPrice })

      //* exit on ma cross
      if (lastPrice <= ma.sl) {
        update({
          orderStatus: "idle",
          exitReason: `lower_than_ma exit: ma ${ma.sl} lastPrice:${lastPrice}`
        })
        //todo accumulatedBidsValue near the selling price
        // const { accumulatedSizes } = await getMaxPositionSize(symbol, lastPrice, entryPosition.xPercent / 8, "toSell");

        // traderBoy().send(`accumulatedSizes: ${accumulatedSizes}`);
        orders.exit({
          symbol,
          qty: sellingQty
        })
      }
      const tp = entryPosition.entry + Math.max(atr * 5, entryPosition.entry * 0.02)
      if (lastPrice >= tp) {
        update({
          orderStatus: "idle",
          exitReason: `take profit hit ${((tp - lastPrice) / lastPrice * 100).toFixed(2)} %: ${symbol}`
        })
        orders.exit({
          symbol,
          qty: sellingQty
        })
      }
      if (lastPrice >= close * (1 + atr / close * 5)) {
        update({
          orderStatus: "idle",
          exitReason: `exit do to spike surge higher than ${atr / close * 5 * 100} %: ${symbol}`
        })
        orders.exit({
          symbol,
          qty: sellingQty,
        });
      }
    } else {
      const nextSL = computeSteppedSL(triggerPrice, lastPrice, entryPosition.xPercent)
      if (nextSL > entryPosition.LastSL * (1.001)) {
        //todo await amendOrder
        update({
          entryPosition: {
            ...entryPosition,
            LastSL: nextSL,
          },
          brokeEven: nextSL >= triggerPrice,
          orderStatus,
        })
        orders.amendOrder({
          symbol,
          sellOrderId: slId,
          nextSL
        })
        // update(symbol, {
        // brokeEven: true,
        //   orderStatus,
        // })
        traderBoy().send(`brokeEven: ${symbol}`);
      }
      if (highestPrice > lastPrice * (1 + (entryPosition.xPercent / 100))) { // xPercent if not broke even yet
        update({
          orderStatus: "idle",
          exitReason: `trailing stop exit: highestPrice ${highestPrice} lastPrice:${lastPrice} x:${entryPosition.xPercent}`
        })
        orders.exit({
          symbol,
          qty: sellingQty
        })
      } else if (lastPrice > (highestPrice || 0)) update({ highestPrice: lastPrice })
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
        update({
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
      trade(investedSymbol).Kill({ exitReason: `symbol timedOut ${investedSymbol},` })
    ])
  }


  loadStrategyConfigurations(strategy);

  trade(symbol).create()



}

export async function ExitTrade(symbol: string) {
  traderBoy().send(`exit d t red heiken candle detected, ${symbol}`);
  await Promise.all([
    orders.exit({
      symbol,
      qty: tradedInstrument.sellingQty,
    }),
  ])
}




