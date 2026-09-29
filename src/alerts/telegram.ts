


import TelegramBot from 'node-telegram-bot-api';


const token = process.env.TELEGRAM_TOKEN;
const chatId = process.env.CHAT_ID
const backTesting = process.env.TRADING_MODE === "backtest"

const bot = !backTesting && new TelegramBot(token, { polling: true });

export function traderBoy() {

  const send = async (text: string) => {
    console.log("🚀 ~ send ~ text:", text)
    try {
      bot.on('polling_error', (error) => {
        console.error('Polling error:', error?.code, error.message);
      });
      // console.log(text)
      if (!bot) return /* console.log(text) */
      const { message_id } = await bot.sendMessage(chatId, text)
      console.log('message_id', message_id)
    } catch (error) {
      console.log("🚀 ~ traderBoy ~ error:", error)
      return null
    }
  }
  return { send }
}
