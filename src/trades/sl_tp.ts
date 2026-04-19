import { TRADE_CONF } from "config";
import { BinanceInstruments } from "./binance/api";
import { traderBoy } from "alerts/telegram";

export function CalculateSL_TP(
  symbol: string,
  exchange: "bybit" | "binance",
  triggerPrice: number,
  close: number,
  open: number,
  atr: number,
  sl_tpRatioString: string,
) {

  const [TP_MULTIPLIER, SL_MULTIPLIER, base] = sl_tpRatioString.split(",")

  // const TP_MULTIPLIER = ratio[0] || TRADE_CONF.TP_MULTIPLIER
  // const SL_MULTIPLIER = ratio[1] || TRADE_CONF.SL_MULTIPLIER
  // const { SL_MULTIPLIER, TP_MULTIPLIER } = TRADE_CONF;

  // const filters = exchange === "binance" && BinanceInstruments[symbol]

  // const MaxMultiplier = filters?.askMultiplierDown || .5

  const BaseValuePrt = (base === "atr" ? atr : Math.abs(close - open)) / open
  const TP = triggerPrice * (1 + BaseValuePrt * +TP_MULTIPLIER)
  const SL = triggerPrice * (1 - Math.min(BaseValuePrt * +SL_MULTIPLIER, 100 /* MaxMultiplier */))

  if (!TP || !SL) {
    traderBoy().send(`
      symbol:${symbol}
      exchange:${exchange}
      baseValue: ${BaseValuePrt}
      `)
    return null
  }

  return {
    TP,
    SL,
  };
}


