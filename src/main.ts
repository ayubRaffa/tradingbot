import { startMonitoringBinance } from "binance/start";
import { startMonitoringBybit } from "bybit/start";


; (async function () {
  startMonitoringBybit().catch(console.error)
  startMonitoringBinance().catch(console.error)
})()