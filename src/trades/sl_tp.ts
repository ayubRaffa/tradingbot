import { TRADE_CONF } from "config";
import { BinanceInstruments } from "./binance/api";

export function CalculateSL_TP(
  symbol: string,
  exchange: "bybit" | "binance",
  triggerPrice: number,
  closePrice: number,
  openPrice: number
) {

  const { SL_MULTIPLIER, TP_MULTIPLIER } = TRADE_CONF;



  const filters = exchange === "binance" && BinanceInstruments[symbol]

  const priceChangePrt = Math.abs(closePrice - openPrice) / openPrice
  const TP = triggerPrice * (1 + priceChangePrt * TP_MULTIPLIER)
  const SL = triggerPrice * (1 - Math.min(priceChangePrt * SL_MULTIPLIER, filters?.askMultiplierDown || .25))

  return {
    TP,
    SL,
  };
}