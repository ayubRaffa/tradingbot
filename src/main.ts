import { startMonitoringBinance } from "binance/start";
import { startMonitoringBybit } from "bybit/start";


; (function () {
  startMonitoringBinance().catch(console.error)
  startMonitoringBybit().catch(console.error)
})()