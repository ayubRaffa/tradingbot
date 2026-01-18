import { traderBoy } from "alerts/telegram";
import { startMonitoringBinance } from "trades/binance/start";
import { startMonitoringBybit } from "trades/bybit/start";



try {
  // startMonitoringBinance()
  startMonitoringBybit()
} catch (error) {
  console.log("🚀 ~ error:", error)
  traderBoy().send(`error at main ${error?.message}`)
}