import { WebsocketClient, RestClientV5 } from "bybit-api";

const rest = new RestClientV5({ testnet: false });
const ws = new WebsocketClient({ market: "v5" });

const symbols = ["BTCUSDT", "ETHUSDT", "SOLUSDT"];
const state: Record<string, any> = {};

async function initSymbol(symbol: string) {
  // Warm-up volume baseline
  const res = await rest.getKline({
    category: "spot",
    symbol,
    interval: "5",
    limit: 20,
  });
  const vols = res.result.list.map((c: any) => parseFloat(c[5]));
  const avgVol = vols.reduce((a, b) => a + b, 0) / vols.length;

  state[symbol] = { avgVol, candles: [], breakout: false };

  // Subscribe to WebSocket streams
  ws.subscribeV5(`kline.5.${symbol}`, "spot");
  ws.subscribeV5(`orderbook.50.${symbol}`, "spot");
  ws.subscribeV5(`publicTrade.${symbol}`, "spot");

  console.log(`Initialized ${symbol} with avgVol ${avgVol}`);
}

// Route messages by topic
ws.on("update", (data) => {
  const { topic, data: payload } = data;

  for (const symbol of symbols) {
    if (topic.includes(symbol)) {
      handleMessage(symbol, topic, payload);
    }
  }
});

function handleMessage(symbol: string, topic: string, payload: any) {
  if (topic.startsWith("kline")) {
    // Process candle
  } else if (topic.startsWith("orderbook")) {
    // Process orderbook
  } else if (topic.startsWith("publicTrade")) {
    // Process trades
  }
}

// Initialize all symbols
(async () => {
  for (const s of symbols) {
    await initSymbol(s);
  }
})();
