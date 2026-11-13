/**
 * Type definitions for execution module
 */

import { strategyReturn } from "types";



export interface TradeValues {
  // symbol?: string;
  sellingQty?: number;
  // entryPrice?: number,,
  triggerPrice?: number;
  orderStatus?: orderTopic["data"][number]["orderStatus"];
  timedOut?: boolean;
  exitReason?: string,
  meanReverted?: boolean,

  note?: string,
  orderLinkId?: string
  orderLinkId_tp?: string,
  orderLinkId_sl?: string,
  size?: number;
  createTime?: number;
  TP?: number,
  SL?: number,
  strategyInfo?: strategyReturn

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
    orderStatus: "Filled" | "Untriggered" | "Triggered" | "Unfilled" | "Waiting" | "idle" | "Rejected" | "PartiallyFilled",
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

