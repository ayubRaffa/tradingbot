import { TRADE_CONF } from "config";
import { BinanceInstruments } from "./binance/api";

export function CalculateSL_TP(
  symbol: string,
  exchange: "bybit" | "binance",
  triggerPrice: number,
  closePrice: number,
  openPrice: number,
  sl_tpRatio: string,
) {
  console.log("🚀 ~ CalculateSL_TP ~ sl_tpRatio:", sl_tpRatio)

  const ratio = sl_tpRatio.split(",").map((e) => +e)
  const TP_MULTIPLIER = ratio[0] || TRADE_CONF.SL_MULTIPLIER
  const SL_MULTIPLIER = ratio[1] || TRADE_CONF.TP_MULTIPLIER
  // const { SL_MULTIPLIER, TP_MULTIPLIER } = TRADE_CONF;

  // const filters = exchange === "binance" && BinanceInstruments[symbol]

  // const MaxMultiplier = filters?.askMultiplierDown || .5

  const priceChangePrt = Math.abs(closePrice - openPrice) / openPrice
  const TP = triggerPrice * (1 + priceChangePrt * TP_MULTIPLIER)
  const SL = triggerPrice * (1 - Math.min(priceChangePrt * SL_MULTIPLIER, 100 /* MaxMultiplier */))

  return {
    TP,
    SL,
  };
}


