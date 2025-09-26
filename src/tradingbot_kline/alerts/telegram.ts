


import TelegramBot from 'node-telegram-bot-api';
import { CombinedSignal } from 'tradingbot_kline/types';


const token = process.env.TELEGRAM_TOKEN;
const bot = new TelegramBot(token, { polling: true });
const chatId = process.env.CHAT_ID

let OnCoolDownPeriod = false


export function traderBoy() {
  const bollingerAlert = ({ adxChange, atr, symbol, trend, isAtrSuffisant, bollingerSignal, lowerB }:
    {
      symbol: string,
      adxChange: number | string,
      trend: string,
      atr: number,
      isAtrSuffisant: boolean,
      bollingerSignal: CombinedSignal
      lowerB: number | string
    }) => {
    send(`
      bollingerAlert !!!
        symbole: ${symbol}
        adxChange: ${adxChange}
        trend: ${trend}
        atr: ${atr.toFixed(2)}
        isAtrSuffisant: ${isAtrSuffisant.valueOf()}
        rsi: ${bollingerSignal.rsi.toFixed(2)}
        wideEnough: ${bollingerSignal.wideEnough.valueOf()}
        signal: ${bollingerSignal.finalSignal}
        lowerB:${lowerB}
        `)
  }
  const reportIssue = (text: string, subject = "something went wrong") => {
    send(`
      subject: ${subject}
      ${text}
      `)
  }
  const imbalance = (symbol: string, imb: number | string, bidQ: number | string, askQ: string | number) => {
    send(`
      subject: imbalance detected
      symbol: ${symbol}
      bidQ: ${bidQ}
      askQ: ${askQ}
      imb: ${imb}
      `)
  }


  const send = async (text: string) => {
    try {
      // setTimeout(() => {
      //   OnCoolDownPeriod = false
      // }, 100);
      // if (OnCoolDownPeriod) return
      // OnCoolDownPeriod = true
      const { message_id } = await bot.sendMessage(chatId, text)
      console.log('message_id', message_id)
    } catch (error) {
      console.log("🚀 ~ traderBoy ~ error:", error)
      return null
    }
  }
  return { imbalance, bollingerAlert, send }
}

// Send a message to a specific chat