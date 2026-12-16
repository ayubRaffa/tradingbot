import { createKey, getKeySections, IntervalToMinutes, KeyToLinkId } from "../../utils";
import { traderBoy } from "alerts/telegram";
import orders from "./orders";
// import { handleBinanceOrderBook } from "Handlers";
import { BOT_CONFIG, TRADE_CONF } from "config";
import { strategyReturn } from "types";
import { CalculateSL_TP, MeanReversionExitStrategy } from "strategies/exitStrategies";
import { TradeValues } from "./types";
import { assetStore } from "candles_Process";
import { decideSize, getCoinEquity } from "./risk-manager";
import { subscribeToKlinesBinance, unsubscribeFromKlinesBinance } from "./api";
import { checkBinanceDelistingSymbol } from "./announcements";

let btcLastPrice: number


export async function handleBinanceTickers(res) {
  if (res.s === "BTCUSDT") {
    btcLastPrice = Number(res.k.c ?? res.k.close)
    return
  }
  if (!TRADES_STATS.has(createKey(res.s, "bn", res.k.i))) return;


  const interval = res.k.i;
  const key = createKey(res.s, "bn", interval)


  const kline = res.k;

  const lastPrice = Number(kline.c ?? kline.close)
  // const t = Number(k.close ?? k.t ?? k[6] ?? 0)


  const state = TRADES_STATS.get(key);

  if (!state.orderStatus) return;

  else if (state.orderStatus.includes("Filled")) {
    traderBoy(`
      ${state.orderStatus} ${key} at ${lastPrice}
      size ${state.size}
      ${state.strategyInfo.Strategies}_${state.strategyInfo.ratio}`)


    const { SL, TP } = CalculateSL_TP(
      key,
      lastPrice,
      state.strategyInfo.candle,
      state.strategyInfo.ratio
    )

    if (!SL || !TP) {
      trade(key).update({ orderStatus: "Untriggered" })
      console.log(`must set tpsl manually : ${key} ${state.strategyInfo.ratio}`)
      return
    }





    const orderLinkId_oco = KeyToLinkId(key, "oco")

    const result = await orders.placeOCO({
      key,
      quantity: state.sellingQty,
      slPrice: SL,
      tpPrice: TP,
      listClientOrderId: orderLinkId_oco
    })
    // orders.placeStopLoss({
    //   key,
    //   quantity: state.sellingQty,
    //   orderLinkId: state.orderLinkId_sl,
    //   triggerPrice: state.SL
    // })
    // orders.placeTakeProfit({
    //   key,
    //   quantity: state.sellingQty,
    //   orderLinkId: state.orderLinkId_tp,
    //   triggerPrice: state.TP
    // })




    trade(key).update({
      orderStatus: "Untriggered",
      // orderLinkId_sl,
      // orderLinkId_tp,
      orderLinkId_oco: result ? orderLinkId_oco : null,
      TP,
      SL,

    });

  }

  else if (state.orderStatus === "Untriggered") {
    const TimeoutPeriod = (state.strategyInfo.periods || TRADE_CONF.TIMEOUT_CANDLE_COUNT) * 60 * 1000 * IntervalToMinutes(interval)

    if (
      state.createTime + TimeoutPeriod < Date.now()
    ) {
      trade(key).Kill({
        exitTrade: true,
        price: lastPrice,
        exitReason: `timedOut: => exit  pnl: ${(lastPrice - state.triggerPrice) / state.triggerPrice * 100} % ${key}`,
      })
    }


    if (
      state.strategyInfo.exitStrategy === "reversion"
      && !state.meanReverted

    ) {
      if (MeanReversionExitStrategy({
        key,
        meanOptions: state.strategyInfo.meanOptions,
        assetLastPrice: lastPrice,
        btcLastPrice,
      }))
        traderBoy(`test meanReverted : ${(lastPrice - state.triggerPrice) / state.triggerPrice * 100} % ${key}`)
      if (res.k.x) {
        const doesRevert = MeanReversionExitStrategy({
          key,
          meanOptions: state.strategyInfo.meanOptions,
          assetLastPrice: lastPrice,
          btcLastPrice,
        })
        if (doesRevert) {
          trade(key).update({
            meanReverted: true
          })
          trade(key).Kill({
            exitReason: `mean reverted to normal: => exit  pnl: ${(lastPrice - state.triggerPrice) / state.triggerPrice * 100} % ${key}`,
            exitTrade: true,
            price: lastPrice
          })
        }
        return
      }
    }
    if (!state.orderLinkId_oco) {
      // const orderLinkId_sl = `${key}.sl.${(Date.now() / 1_000).toFixed(0)}`
      // const orderLinkId_tp = `${key}.tp.${(Date.now() / 1_000).toFixed(0)}`

      if (lastPrice >= state.TP) {

        trade(key).Kill({
          exitTrade: true,
          price: lastPrice,
          exitReason: `profit > tp , ${state.TP}: ${key}`
        })
      } else
        if (lastPrice <= state.SL) {

          trade(key).Kill({
            exitTrade: true,
            price: lastPrice,
            exitReason: `price < sl , ${state.SL}: ${key}`
          })
        }
    }



  }



}

export const TRADES_STATS = new Map<string, TradeValues>()
export const trade = (key: string) => {
  try {
    const tradeState = TRADES_STATS.get(key)
    const { interval, symbol } = getKeySections(key)
    return {
      create: async (strategyInfo: strategyReturn) => {
        console.log("🚀 ~ trade ~ strategyInfo:", strategyInfo)
        if (tradeState) {
          console.log(`trade already exist: ${key} status :${tradeState.orderStatus}`)
          return
        }

        const coin = assetStore.get(key)
        if (!coin)
          return traderBoy(`coin not found ${key}: ${coin}`);



        const symbolCount = Array.from(TRADES_STATS.keys()).filter((k) => getKeySections(k).symbol === symbol).length

        if (symbolCount >= 1) {
          console.log(`trading twice forbidden  : ${symbol}`)
          return
        }



        TRADES_STATS.set(key, {
          orderStatus: "idle"
        })

        // const [size, willBeDelisted] = await Promise.all([
        // ])

        const size = await decideSize(key)
        if (!size)
          return TRADES_STATS.delete(key)


        if (await checkBinanceDelistingSymbol(key))
          return TRADES_STATS.delete(key)


        // const taggedCoins = await getBinanceTaggedTokens()
        // if (!taggedCoins.find((e) => e.symbols.includes(symbol)))

        const clientOrderId = KeyToLinkId(key, "buy")

        const createTime = Date.now();


        trade(key).update({
          orderStatus: "Waiting",
          createTime,
          size,
          orderLinkId: clientOrderId,
          strategyInfo
        });

        const order = await orders.placeLimitBuyOrder({
          key,
          qty: size,
          clientOrderId,
          price: strategyInfo.candle.k.c,//closing price of the matching candle
        });

        if (!order) {
          return trade(key).Kill({ exitReason: "buy order error" })
        }
        traderBoy(`limit was set ${key}, price: ${strategyInfo.candle.k.c}, qty: ${size}`)

        if (interval !== BOT_CONFIG.INTERVALS.BN[0])
          subscribeToKlinesBinance([symbol], interval)

        setTimeout(async () => {
          const tradeState = TRADES_STATS.get(key)
          //if order did not execute after a period of time => cancel
          if (tradeState.orderStatus === "Unfilled" || tradeState.orderStatus === "Waiting") {
            await orders.cancelOrder({
              key,
              sellOrderLinkId: tradeState.orderLinkId
            })
            const { equity, usdValue } = await getCoinEquity(symbol)
            traderBoy(`equity: ${equity},usdtValue ${usdValue}`)
            if (usdValue > TRADE_CONF.MIN_SIZE.BN) {
              trade(key)
                .update({
                  triggerPrice: usdValue / equity,
                  orderStatus: "PartiallyFilled",
                  // usdtValue: +execValue,
                  sellingQty: equity,
                });
            } else {
              trade(key).Kill({ exitReason: `usdValue < MIN => trade canceled ${key} : usdtValue: ${usdValue}, equity:${equity} ` });
            }
          }
        }, TRADE_CONF.CANCEL_LIMIT_TIMEOUT);


      },
      update: (values: TradeValues) => {
        if (!tradeState) {
          traderBoy(`no trade for this key: ${key} `)
          return
        }

        Object.keys(values).forEach((v) => {
          if (values[v]) {
            tradeState[v] = values[v];
          }
        });
      },
      Kill: async (options: { exitTrade?: boolean, exitReason?: string, price?: number }) => {
        if (!tradeState) {
          console.log(`no trade to kill for this key: ${key} `)
          return
        }

        if (interval !== BOT_CONFIG.INTERVALS.BN[0])
          unsubscribeFromKlinesBinance([symbol], interval)


        await Promise.all([
          orders.cancelOrder({
            key,
            sellOrderLinkId: tradeState.orderLinkId
          }),
          orders.cancelOrder({
            key,
            sellOrderLinkId: tradeState.orderLinkId_sl
          }),
          orders.cancelOrder({
            key,
            sellOrderLinkId: tradeState.orderLinkId_tp
          })
        ])

        const reason = options?.exitReason || tradeState?.exitReason || `limit hit: ${key}`

        if (options.exitTrade) {

          const order = await orders.placeLimitSellOrder({
            key,
            qty: tradeState.sellingQty,
            clientOrderId: KeyToLinkId(key, "sell"),
            price: options.price
          })
          if (order) {
            // trade(key)["update"]({
            //   orderStatus: "Unfilled"
            // })
            traderBoy(`sell limit placed : ${reason}`)
          }
        } else {
          // TRADES_STATS.delete(key);
          traderBoy(`trade canceled : ${reason} `);
        }
        TRADES_STATS.delete(key);


        // if (!TRADES_STATS.size) {
        //   await PrivateConnection.disconnect()
        //   PrivateConnection = null
        // }

        /*
  if (options.tradeExit) {
          if (options.tradeExit.type === "market") {

            const order = await orders.exit({
              key,
              qty: tradeState.sellingQty
            })
            if (order)
              traderBoy(`market sell order : ${reason}`)

            TRADES_STATS.delete(key);

          } else {
            setTimeout(async () => {
              await orders.cancelOrder({
                key,
                sellOrderLinkId: tradeState.SellOrderLinkId
              })
              trade(key).Kill({ exitReason: `sell order timeout `, tradeExit: { type: "market" } })
            }, TRADE_CONF.CANCEL_LIMIT_TIMEOUT);

            const order = await orders.limitSellOrder({
              key,
              qty: tradeState.sellingQty,
              clientOrderId: KeyToLinkId(key, "sell"),
              price: options.tradeExit.price
            })
            if (order)
              traderBoy(`market sell order : ${reason}`)
          }
        } else {
          traderBoy(`trade canceled : ${reason} ${key}`);
          TRADES_STATS.delete(key);

        }
        */
      }
    }
  } catch (error) {
    traderBoy(`trade error: ${JSON.stringify(error)}`);

  }
}

export async function ExitTrade(key: string, reason: string) {
  await trade(key).Kill({ exitTrade: true, exitReason: reason })

}
export async function TradeAtBinance(
  key: string,
  strategyInfo: strategyReturn
) {
  await trade(key).create(strategyInfo)
}

