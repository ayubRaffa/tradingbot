import { traderBoy } from "alerts/telegram";
import { tradesState as binanceTradesState } from "trades/binance/risk-manager";
import { startMonitoringBinance } from "trades/binance/start";
import { tradesState as bybitTradesState } from "trades/bybit/risk-manager";
import { startMonitoringBybit } from "trades/bybit/start";

setInterval(() => {
  traderBoy().send(`
    bybit open trades: ${bybitTradesState.size}
    binance open trades: ${binanceTradesState.size}
    `)
}, 1000 * 60 * 60 * 6);

try {
  startMonitoringBinance()
  startMonitoringBybit()
} catch (error) {
  console.log("🚀 ~ error:", error)
  traderBoy().send(`error at main ${error?.message}`)
}