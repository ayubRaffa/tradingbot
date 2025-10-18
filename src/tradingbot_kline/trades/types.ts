/**
 * Type definitions for execution module
 */

export interface Strateries {
  name: "oversold" | "breakOut" | "MultiFrameAdx" | "movingAverageX" | "maAlign"
}

export interface InvestementValues {
  symbol?: string;
  sellingQty?: number;
  // entryPrice?: number,,
  orderId?: string;
  triggerPrice?: number;
  orderStatus?: orderTopic["data"][number]["orderStatus"];
  slId?: string;
  /*   tpId?: string; */
  timedOut?: boolean;
  brokeEven?: boolean
  highestPrice?: number
  strategy?: Strateries["name"]
  entryPosition?: {
    ts: number;
    size: number;
    LastSL: number;
    entry: number;
    xPercent: number;
  };
}

export interface TradeOrder {
  status?: "filled" | "failed"
  symbol: string;
  action: 'buy' | 'sell';
  quantity: number;
  type: 'market' | 'limit';
  price?: number; // For limit orders
  timestamp: number;
}

export interface TradeExecutionResult {
  success: boolean;
  orderId: string;
  filledPrice: number;
  filledQuantity: number;
  commission: number;
  timestamp: number;
  message?: string;
}

export interface Position {
  symbol: string;
  quantity: number;
  entryPrice: number;
  currentValue: number;
  unrealizedPnl: number;
  timestamp: number;
}

export interface AccountBalance {
  totalBalance: number;
  availableBalance: number;
  positions: Position[];
  timestamp: number;
}

export interface ExecutionConfig {
  mode: 'PAPER' | 'LIVE';
  paperTrading: {
    initialBalance: number;
    commissionRate: number;
    slippageModel: 'fixed' | 'percentage' | 'volume-based';
    slippageValue: number;
  };
  liveTrading: {
    apiKey: string;
    apiSecret: string;
    baseURL: string;
    testnet: boolean;
  };
}

export interface SlippageModel {
  calculateSlippage: (quantity: number, marketPrice: number, action: 'buy' | 'sell') => number;
}

export interface tickersTopic {
  "topic": "tickers.BTCUSDT",
  "type": "snapshot" | "delta",
  "data": {
    "symbol": "BTCUSDT",
    "tickDirection": "PlusTick",
    "price24hPcnt": "0.017103",
    "lastPrice": "17216.00",
    "prevPrice24h": "16926.50",
    "highPrice24h": "17281.50",
    "lowPrice24h": "16915.00",
    "prevPrice1h": "17238.00",
    "markPrice": "17217.33",
    "indexPrice": "17227.36",
    "openInterest": "68744.761",
    "openInterestValue": "1183601235.91",
    "turnover24h": "1570383121.943499",
    "volume24h": "91705.276",
    "nextFundingTime": "1673280000000",
    "fundingRate": "-0.000212",
    "bid1Price": "17215.50",
    "bid1Size": "84.489",
    "ask1Price": "17216.00",
    "ask1Size": "83.020"
  },
  "cs": 24987956059,
  "ts": 1673272861686
}

export interface orderTopic {
  topic: "order",
  id: string,
  creationTime: number,
  data:
  {
    category: "spot",
    symbol: string,
    orderId: string,
    orderLinkId: string,
    blockTradeId: "",
    side: "Buy" | "Sell",
    positionIdx: 0,
    orderStatus: "Filled" | "Untriggered" | "Triggered" | "Rejected" | "Deactivated" | "Unfilled" | "Waiting",
    cancelType: "UNKNOWN",
    rejectReason: "EC_NoError",
    timeInForce: "IOC",
    isLeverage: "0",
    price: "0",
    qty: "100.000000",
    avgPrice: "0.1309",
    leavesQty: "0",
    leavesValue: "0.000000",
    cumExecQty: "763.941940412528647822",
    cumExecValue: "100.000000",
    cumExecFee: "0.763941940412528647",
    orderType: "Market",
    stopOrderType: "",
    orderIv: "",
    triggerPrice: "0.0000",
    takeProfit: "0.0000",
    stopLoss: "0.0000",
    triggerBy: "",
    tpTriggerBy: "",
    slTriggerBy: "",
    triggerDirection: 0,
    placeType: "",
    lastPriceOnCreated: "0.1309",
    closeOnTrigger: false,
    reduceOnly: false,
    smpGroup: 0,
    smpType: "None",
    smpOrderId: "",
    slLimitPrice: "0.0000",
    tpLimitPrice: "0.0000",
    marketUnit: "quoteCoin",
    createdTime: "1758062207979",
    updatedTime: "1758062207980",
    feeCurrency: "COOKIE",
    slippageTolerance: "",
    slippageToleranceType: "UNKNOWN",
  }[],
  wsKey: "v5Private",
  isWSAPIResponse: undefined,
}

export interface walletTopic {
  id: string,
  topic: "wallet",
  creationTime: number,
  data:
  {
    accountIMRate: "0",
    accountMMRate: "0",
    accountIMRateByMp: "0",
    accountMMRateByMp: "0",
    totalEquity: "50036.84759945",
    totalWalletBalance: "48502.92263938",
    totalMarginBalance: "48502.92263938",
    totalAvailableBalance: "48502.92263938",
    totalPerpUPL: "0",
    totalInitialMargin: "0",
    totalMaintenanceMargin: "0",
    totalInitialMarginByMp: "0",
    totalMaintenanceMarginByMp: "0",
    coin: object[],
    accountLTV: "0",
    accountType: "UNIFIED",
  }[]
  ,
  wsKey: "v5Private",
  isWSAPIResponse: undefined,
}

export interface executionTopic {

  topic: "execution",
  id: string,
  creationTime: number,
  data:
  {
    category: "spot",
    symbol: "COOKIEUSDT",
    closedSize: "",
    execFee: "0.763941940412528647",
    execId: "1756971380646834252",
    execPrice: "0.1309",
    execQty: "763.941940412528647822",
    execType: "Trade",
    execValue: "100.000000",
    feeRate: "0.001",
    tradeIv: "",
    markIv: "",
    blockTradeId: "",
    markPrice: "",
    indexPrice: "",
    underlyingPrice: "",
    leavesQty: "0",
    orderId: "2041168174862568704",
    orderLinkId: "bad05d46-e447-4a4d-872b-d788ef485236",
    orderPrice: "0",
    orderQty: "0.00",
    orderType: "Market",
    stopOrderType: "",
    side: "Buy",
    execTime: "1758062207979",
    isLeverage: "0",
    isMaker: false,
    seq: 140697184941864,
    marketUnit: "quoteCoin",
  }[]
  ,
  wsKey: "v5Private",
  isWSAPIResponse: undefined,
}

export interface order {
  symbol: "DOGSUSDT",
  orderType: "Market",
  orderLinkId: "2045513922655816961",
  slLimitPrice: "0",
  orderId: "2045513922655816960",
  cancelType: "UNKNOWN",
  avgPrice: "0.0001207",
  stopOrderType: "",
  lastPriceOnCreated: "",
  orderStatus: "Filled",
  takeProfit: "0",
  cumExecValue: "77.0000000",
  smpType: "None",
  triggerDirection: 0,
  blockTradeId: "",
  rejectReason: "EC_NoError",
  isLeverage: "0",
  price: "0",
  orderIv: "",
  createdTime: "1758580261486",
  tpTriggerBy: "",
  positionIdx: 0,
  trailingPercentage: "0",
  timeInForce: "IOC",
  leavesValue: "0.0000000",
  basePrice: "0.0001207",
  updatedTime: "1758580261486",
  side: "Buy",
  smpGroup: 0,
  triggerPrice: "0.0000000",
  tpLimitPrice: "0",
  trailingValue: "0",
  cumExecFee: "637.945318972659486329",
  slTriggerBy: "",
  leavesQty: "0",
  closeOnTrigger: false,
  slippageToleranceType: "UNKNOWN",
  placeType: "",
  cumExecQty: "637945.318972659486329743",
  reduceOnly: false,
  activationPrice: "0",
  qty: "77.0000000",
  stopLoss: "0",
  marketUnit: "quoteCoin",
  smpOrderId: "",
  slippageTolerance: "",
  triggerBy: "",
  extraFees: "",
}