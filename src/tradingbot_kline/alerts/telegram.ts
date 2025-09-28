


import TelegramBot from 'node-telegram-bot-api';

const token = process.env.TELEGRAM_TOKEN;
const bot = new TelegramBot(token, { polling: true });
const chatId = process.env.CHAT_ID

let OnCoolDownPeriod = false


export function traderBoy() {

  const send = async (text: string) => {
    try {
      const { message_id } = await bot.sendMessage(chatId, text)
      console.log('message_id', message_id)
    } catch (error) {
      console.log("🚀 ~ traderBoy ~ error:", error)
      return null
    }
  }
  return {  send }
}
