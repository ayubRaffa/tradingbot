import { traderBoy } from "alerts/telegram";
import { TRADES_STATS as binanceTRADES_STATS } from "trades/binance/trading";
import { TRADES_STATS as bybitTRADES_STATS } from "trades/bybit/trading";
import { TRADES_STATS as mexcTRADES_STATS } from "trades/mexc/trading";
import { startMonitoringMexc } from "trades/mexc/start";
import { startMonitoringBinance } from "trades/binance/start";
import { startMonitoringBybit } from "trades/bybit/start";
import { restClient } from "trades/binance/api";


setInterval(() => {
  traderBoy(`
    bybit open trades: ${bybitTRADES_STATS?.size}
    mexc open trades: ${mexcTRADES_STATS?.size}
    binance open trades: ${binanceTRADES_STATS?.size}
    `)
}, 1000 * 60 * 60 * 12);

try {
  // startMonitoringBinance()
  startMonitoringBybit()
  // startMonitoringMexc()
} catch (error) {
  console.log("🚀 ~ error:", error)
  traderBoy(`error at main ${error?.message}`)
}

