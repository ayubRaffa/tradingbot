import { traderBoy } from "alerts/telegram";
import { startMonitoringBinance } from "binance/start";
import { startMonitoringBybit } from "bybit/start";



try {
  startMonitoringBinance()
  startMonitoringBybit()
} catch (error) {
  console.log("🚀 ~ error:", error)
  traderBoy().send(`error at main ${error?.message}`)
}