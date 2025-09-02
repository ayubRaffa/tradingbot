import { WebsocketClient, RestClientV5 } from "bybit-api";

// Create REST and WebSocket clients (single instance each)
const rest = new RestClientV5({ testnet: false });
const ws = new WebsocketClient();

// Configure symbols and timeframe
const symbols = ["BTCUSDT", "ETHUSDT", "SOLUSDT"];
const interval = "5"; // 5m candles
const warmupCandles = 20; // use 20 historical candles for avg volume

// State container: one per symbol
interface SymbolState {
  avgVol: number;
  lastClosedCandle?: any;
  breakout: boolean;
  trades: number;
  bidVolume: number;
  askVolume: number;
}

const state: Record<string, SymbolState> = {};

const symbolsToMonitor:string[] = []

// ---- INITIALIZATION ----
async function initSymbol(symbol: string) {
  // 1) Fetch warm-up candles for volume baseline
  const res = await rest.getKline({
    category: "spot",
    symbol,
    interval,
    limit: warmupCandles,
  });

  const vols = res.result.list.map((c: any) => parseFloat(c[5])); // index 5 = volume
  const avgVol = vols.reduce((a, b) => a + b, 0) / vols.length;

  // Initialize state
  state[symbol] = {
    avgVol,
    breakout: false,
    trades: 0,
    bidVolume: 0,
    askVolume: 0,
  };

  // Subscribe to streams for this symbol
  ws.subscribeV5(`kline.${interval}.${symbol}`, "spot");
  ws.subscribeV5(`publicTrade.${symbol}`, "spot");
  ws.subscribeV5(`orderbook.50.${symbol}`, "spot");

  console.log(`✅ Initialized ${symbol}, baseline avgVol=${avgVol.toFixed(2)}`);
}

// ---- MESSAGE ROUTER ----
ws.on("update", (msg) => {
  const { topic, data } = msg;
  if (!topic || !data) return;

  // Route messages to handlers based on symbol
  for (const symbol of symbols) {
    if (topic.includes(symbol)) {
      handleMessage(symbol, topic, data);
    }
  }
});

// ---- MESSAGE HANDLERS ----
function handleMessage(symbol: string, topic: string, data: any) {
  if (topic.startsWith("kline")) {
    handleKline(symbol, data[0]);
  } else if (topic.startsWith("publicTrade")) {
    handleTrades(symbol, data);
  } else if (topic.startsWith("orderbook")) {
    handleOrderbook(symbol, data);
  }
}

// Candle handler
function handleKline(symbol: string, candle: any) {
  const s = state[symbol];
  const isClosed = candle.confirm === true;

  if (isClosed) {
    const volume = parseFloat(candle.volume);

    if (volume > s.avgVol * 2) {
      s.breakout = true;
      console.log(
        `🔥 Breakout detected on ${symbol}! vol=${volume} avgVol=${s.avgVol.toFixed(
          2
        )}`
      );
    } else {
      s.breakout = false;
    }

    // Update avgVol with EMA (keeps adapting)
    s.avgVol = s.avgVol * 0.9 + volume * 0.1;
    s.lastClosedCandle = candle;
  }
}

// Trade handler
function handleTrades(symbol: string, trades: any[]) {
  const s = state[symbol];
  for (const t of trades) {
    const size = parseFloat(t.v); // trade size
    if (t.S === "Buy") s.bidVolume += size;
    else if (t.S === "Sell") s.askVolume += size;
  }

  // If in breakout, check confirmation
  if (s.breakout) {
    if (s.bidVolume > s.askVolume * 1.5) {
      console.log(
        `✅ ${symbol} breakout looks STRONG (bids > asks). Bid=${s.bidVolume}, Ask=${s.askVolume}`
      );
    } else if (s.askVolume > s.bidVolume * 1.5) {
      console.log(
        `⚠️ ${symbol} breakout looks WEAK (sellers dominate). Bid=${s.bidVolume}, Ask=${s.askVolume}`
      );
    }
  }
}

// Orderbook handler (simplified imbalance check)
function handleOrderbook(symbol: string, ob: any) {
  const s = state[symbol];
  const bids = ob.b.slice(0, 10).reduce((a: number, b: any) => a + parseFloat(b[1]), 0);
  const asks = ob.a.slice(0, 10).reduce((a: number, b: any) => a + parseFloat(b[1]), 0);

  if (s.breakout) {
    if (bids > asks * 1.5) {
      console.log(`📈 ${symbol} orderbook supports breakout (bids >> asks)`);
    } else if (asks > bids * 1.5) {
      console.log(`📉 ${symbol} orderbook weakens breakout (asks >> bids)`);
    }
  }
}

// ---- START ALL SYMBOLS ----
(async () => {
  for (const s of symbols) {
    await initSymbol(s);
  }
})();
