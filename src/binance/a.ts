import Binance from 'binance-api-node'
import { WebsocketClient, MainClient, TradingDayTickerArray } from 'binance';


const client = Binance()
export const restClient = new MainClient({ testnet: false });


// console.log((await client.exchangeInfo()).symbols)
// console.log((await restClient.getExchangeInfo()).symbols.map((e) => {
//   return {
//     s: e.symbol,
//     tickSize: e.filters.find((e) => e.filterType === "PRICE_FILTER").tickSize,
//     stepSize: e.filters.find((e) => e.filterType === "LOT_SIZE").stepSize,
//   }
// }))

const response = await restClient.getKlines({
  symbol: "BTCUSDT",
  interval: "1m",
  limit: 2
})
console.log("🚀 ~ response:", response)
