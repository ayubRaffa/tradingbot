import { traderBoy } from "alerts/telegram";
import { TRADES_STATS as binanceTRADES_STATS } from "trades/binance/trading";
import { TRADES_STATS as bybitTRADES_STATS } from "trades/bybit/trading";
import { TRADES_STATS as mexcTRADES_STATS } from "trades/mexc/trading";
import { startMonitoringMexc } from "trades/mexc/start";


setInterval(() => {
  traderBoy().send(`
    bybit open trades: ${bybitTRADES_STATS?.size}
    mexc open trades: ${mexcTRADES_STATS?.size}
    binance open trades: ${binanceTRADES_STATS?.size}
    `)
}, 1000 * 60 * 60 * 12);

try {
  // startMonitoringBinance()
  // startMonitoringBybit()
  startMonitoringMexc()
} catch (error) {
  console.log("🚀 ~ error:", error)
  traderBoy().send(`error at main ${error?.message}`)
}
