export interface MexcInstrument {
  quotePrecision: number;
  stepSize: number;
  tickSize: number;
};

export interface MexcOrderUpdate {

  channel: "spot@private.orders.v3.api.pb",
  symbol: "MXUSDT",
  sendTime: 1791152537578,
  privateOrders: {
    id: "C02__735556357901475840030",
    clientId: "",
    price: "1.9763",
    quantity: "0",
    amount: "1.1",
    avgPrice: "1.8824",
    orderType: number,
    tradeType: number,
    isMaker: false,
    remainAmount: "0.027032",
    remainQuantity: "0",
    cumulativeQuantity: "0.57",
    cumulativeAmount: "1.072968",
    status: number,
    createTime: 1791152537565,
    lastDealQuantity: "0.57",
  },
}
export interface MexcDealsUpdate {

  channel: "spot@private.orders.v3.api.pb",
  symbol: "MXUSDT",
  sendTime: 1791152537578,
  privateOrders: {
    price: "1.8854",
    quantity: "0.58",
    amount: "1.093532",
    tradeType: number,
    tradeId: "735561549069897728X1",
    orderId: "C02__735561549069897728030",
    feeAmount: "0.000546766",
    feeCurrency: "USDT",
  }
}

export interface mexcUserData {
  symbol: "MXUSDT",

  price: "1.8854",
  quantity: "0.58",
  amount: "1.093532",
  tradeType: number,
  tradeId: "735561549069897728X1",
  orderId: "C02__735561549069897728030",
  feeAmount: "0.000546766",
  feeCurrency: "USDT",
  id: "C02__735556357901475840030",
  clientId: "",
  avgPrice: "1.8824",
  orderType: 5,
  isMaker: false,
  remainAmount: "0.027032",
  remainQuantity: "0",
  cumulativeQuantity: "0.57",
  cumulativeAmount: "1.072968",
  status: 3,
  createTime: 1791152537565,
  lastDealQuantity: "0.57",
}