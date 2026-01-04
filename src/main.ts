import { startMonitoringBinance } from "binance/start";
import { startMonitoringBybit } from "bybit/start";


; (async function () {
  // await startMonitoringBybit().catch(console.error)
  await startMonitoringBinance().catch(console.error)
})()