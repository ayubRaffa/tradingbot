/**
 * Type definitions for execution module
 */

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
    orderStatus: "Filled" | "Untriggered" | "Triggered" | "Rejected",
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
    coin: Object[],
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
