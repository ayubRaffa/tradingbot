import { RestClientV5 } from "bybit-api";
import { TradeOrder } from "./types";




console.log("🚀 ~ process.env.BYBIT_API_KEY:", process.env.BYBIT_TEST_KEY)
console.log("🚀 ~ process.env.BYBIT_API_SECRET:", process.env.BYBIT_TEST_SECRET)
const client = new RestClientV5({
  key: process.env.BYBIT_API_KEY,
  secret: process.env.BYBIT_API_SECRET,
  // testnet: true,
  // demoTrading: true
})


export async function getBalance() {
  const Equity = (await client.getWalletBalance({ accountType: "UNIFIED" })).result.list[0].totalEquity
  console.log("🚀 ~ getBalance ~ Equity:", Equity)
}
export async function placeOrder(params: { symbol: string, quantity: number }) {
  client.submitOrder({
    category: "spot",
    orderType: 'Market',
    symbol: params.symbol,
    side: "Buy",
    qty: params.quantity.toString()
  })
}
getBalance()