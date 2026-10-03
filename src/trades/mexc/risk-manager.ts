import protobuf from "protobufjs";

export async function initializeMexcPrivateWebSocket() {
  const API_KEY = process.env.MEXC_API_KEY!;
  const BASE_URL = "https://api.mexc.com";
  const WS_URL = "wss://wbs-api.mexc.com/ws";

  let ws: WebSocket | null = null;
  let listenKey: string | null = null;
  let keepAliveTimer: ReturnType<typeof setInterval> | null = null;
  let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  let stopping = false;

  // MEXC PrivateOrdersV3Api protobuf definition
  const proto = `
    syntax = "proto3";

    message PrivateOrdersV3Api {
      string id = 1;
      string clientId = 2;

      string price = 3;
      string quantity = 4;
      string amount = 5;
      string avgPrice = 6;

      int32 orderType = 7;
      int32 tradeType = 8;
      bool isMaker = 9;

      string remainAmount = 10;
      string remainQuantity = 11;
      optional string lastDealQuantity = 12;

      string cumulativeQuantity = 13;
      string cumulativeAmount = 14;

      int32 status = 15;
      int64 createTime = 16;

      optional string market = 17;
      optional int32 triggerType = 18;
      optional string triggerPrice = 19;
      optional int32 state = 20;

      optional string ocoId = 21;
      optional string routeFactor = 22;

      optional string symbolId = 23;
      optional string marketId = 24;

      optional string marketCurrencyId = 25;
      optional string currencyId = 26;
    }
  `;

  const root = protobuf.parse(proto).root;
  const PrivateOrdersV3Api = root.lookupType(
    "PrivateOrdersV3Api"
  );

  async function createListenKey() {
    const response = await fetch(
      `${BASE_URL}/api/v3/userDataStream`,
      {
        method: "POST",
        headers: {
          "X-MEXC-APIKEY": API_KEY,
        },
      }
    );

    if (!response.ok) {
      throw new Error(
        `Create listenKey failed: ${response.status} ${await response.text()}`
      );
    }

    const data = await response.json() as {
      listenKey: string;
    };

    return data.listenKey;
  }

  async function keepAliveListenKey() {
    if (!listenKey) return;

    try {
      const response = await fetch(
        `${BASE_URL}/api/v3/userDataStream?listenKey=${encodeURIComponent(listenKey)}`,
        {
          method: "PUT",
          headers: {
            "X-MEXC-APIKEY": API_KEY,
          },
        }
      );

      if (!response.ok) {
        console.error(
          "MEXC listenKey keepalive failed:",
          await response.text()
        );
      }
    } catch (error) {
      console.error(
        "MEXC listenKey keepalive error:",
        error
      );
    }
  }

  function startKeepAlive() {
    if (keepAliveTimer) {
      clearInterval(keepAliveTimer);
    }

    // Renew every 30 minutes.
    keepAliveTimer = setInterval(
      keepAliveListenKey,
      30 * 60 * 1000
    );
  }

  function cleanup() {
    if (keepAliveTimer) {
      clearInterval(keepAliveTimer);
      keepAliveTimer = null;
    }

    if (ws) {
      ws.onopen = null;
      ws.onmessage = null;
      ws.onerror = null;
      ws.onclose = null;

      try {
        ws.close();
      } catch { /* empty */ }

      ws = null;
    }
  }

  function reconnect() {
    if (stopping || reconnectTimer) return;

    reconnectTimer = setTimeout(async () => {
      reconnectTimer = null;

      try {
        await connect();
      } catch (error) {
        console.error(
          "MEXC reconnect failed:",
          error
        );

        reconnect();
      }
    }, 5000);
  }

  function handleOrder(order: any) {
    console.log(
      "🚀 MEXC ORDER:",
      order
    );

    const symbol =
      order.symbolId ||
      order.market ||
      order.marketId;

    const side =
      Number(order.tradeType) === 1
        ? "BUY"
        : Number(order.tradeType) === 2
          ? "SELL"
          : "UNKNOWN";

    /*
      MEXC status:

      1 = NEW
      2 = FILLED
      3 = PARTIALLY_FILLED
      4 = CANCELED
      5 = PARTIALLY_CANCELED
    */

    const status = Number(order.status);

    if (status === 2) {
      const quantity =
        Number(order.cumulativeQuantity);

      const amount =
        Number(order.cumulativeAmount);

      const avgPrice =
        Number(order.avgPrice);

      console.log({
        symbol,
        side,
        status: "FILLED",
        quantity,
        amount,
        avgPrice,
      });

      /*
       * Put your existing Binance logic here.
       *
       * BUY:
       *
       * const k = getKeySects(...);
       * const key = getKey(k.symbol, k.interval);
       *
       * trade(key).update({
       *   orderStatus: "Filled",
       *   triggerPrice: avgPrice,
       *   sellingQty:
       *      quantity * (1 - TRADE_CONF.EXCHANGE_FEE),
       * });
       *
       *
       * SELL:
       *
       * trade(key).Kill({
       *   ...
       * });
       */
    }

    if (status === 4 || status === 5) {
      console.log(
        "🚀 MEXC ORDER CANCELLED:",
        {
          symbol,
          side,
          status,
        }
      );
    }
  }

  async function connect() {
    if (stopping) return;

    cleanup();

    listenKey = await createListenKey();

    console.log(
      "🔑 MEXC listenKey created"
    );

    ws = new WebSocket(
      `${WS_URL}?listenKey=${listenKey}`
    );

    ws.binaryType = "arraybuffer";

    ws.onopen = () => {
      console.log(
        "🟢 MEXC private WebSocket connected"
      );

      ws!.send(
        JSON.stringify({
          method: "SUBSCRIPTION",
          params: [
            "spot@private.orders.v3.api.pb",
          ],
        })
      );

      startKeepAlive();
    };

    ws.onmessage = (event) => {
      try {
        // Subscription ACK / server messages
        if (typeof event.data === "string") {
          try {
            const message =
              JSON.parse(event.data);

            console.log(
              "MEXC WS:",
              message
            );
          } catch {
            console.log(
              "MEXC WS text:",
              event.data
            );
          }

          return;
        }

        // Protobuf order message
        const bytes =
          event.data instanceof ArrayBuffer
            ? new Uint8Array(event.data)
            : new Uint8Array(event.data);

        const decoded =
          PrivateOrdersV3Api.decode(bytes);

        const order =
          PrivateOrdersV3Api.toObject(decoded, {
            longs: Number,
            enums: Number,
            defaults: false,
          });

        handleOrder(order);
      } catch (error) {
        console.error(
          "MEXC WS message decode error:",
          error
        );
      }
    };

    ws.onerror = (error) => {
      console.error(
        "🔴 MEXC private WebSocket error:",
        error
      );
    };

    ws.onclose = () => {
      console.log(
        "🔌 MEXC private WebSocket closed"
      );

      cleanup();
      reconnect();
    };
  }

  await connect();

  return {
    close() {
      stopping = true;

      if (reconnectTimer) {
        clearTimeout(reconnectTimer);
        reconnectTimer = null;
      }

      cleanup();
    },
  };
}

initializeMexcPrivateWebSocket()