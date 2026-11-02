/**
 * Type definitions for execution module
 */

import { strategyReturn } from "types";



export interface TradeValues {
  // symbol?: string;
  sellingQty?: number;
  // entryPrice?: number,,
  triggerPrice?: number;
  orderStatus?: orderStatus;
  timedOut?: boolean;
  // brokeEven?: boolean
  highestPrice?: number
  exitReason?: string,
  meanReverted?: boolean,

  note?: string,
  orderLinkId?: string,
  SellOrderLinkId?: string
  orderLinkId_tp?: string,
  orderLinkId_sl?: string,
  orderLinkId_oco?: string,
  size?: number;
  createTime?: number;
  TP?: number,
  SL?: number,
  strategyInfo?: strategyReturn
}





type orderStatus = "Filled" | "Untriggered" | "Triggered" | "Unfilled" | "Waiting" | "idle" | "Rejected"



