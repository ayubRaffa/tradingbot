import { RestClientV5 } from "bybit-api";
import { prepareOrder } from "./trades/risk-manager";
import { WsOptions } from "./trades/config";

async function a(params: { symbol: string, trigger: number, xpercent: number }) {
    try {
        const order = await new RestClientV5(WsOptions).setTradingStop({
            category: "spot",
            symbol: params.symbol,
            trailingStop: (params.xpercent * params.trigger / 100).toString(),
            // price: params.closePrice.toString()
            // orderFilter: "StopOrder",
            positionIdx: 0,

        })
        console.log("🚀 ~ placeOrder ~ order:", order)
        if (!order.result) throw order

        return order.result
    } catch (error) {
        console.log("🚀 ~ a ~ error:", error)
        return null
        // process.exit(1)
    }
}

a({ symbol: "ETHUSDT", trigger: 1.736, xpercent: 1 })