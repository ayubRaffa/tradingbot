
import { exchanges } from '../../types';
import { getKeySections } from '../../utils';
import { traderBoy } from '../../alerts/telegram';
import { assetStore } from 'candles_Process';
import { BybitInstruments, unsubscribeFromKlines } from './api';

async function getRecentAnnouncements() {
  const announcementPages = 5
  const announcementPageSize = 50
  const all = [];

  for (let page = 1; page <= announcementPages; page++) {
    const response = await fetch(
      'https://api.bybit.com/v5/announcements/index?' +
      new URLSearchParams({
        locale: 'en-US',
        page: String(page),
        limit: String(announcementPageSize),
      }),
      { signal: AbortSignal.timeout(15_000) }
    );

    if (!response.ok) {
      throw new Error(`Announcements HTTP ${response.status}`);
    }

    const data = await response.json();
    console.log("🚀 ~ getRecentAnnouncements ~ data:",
      data.result.list[0])
    if (data.retCode !== 0 || !Array.isArray(data.result?.list)) {
      throw new Error(
        `Announcements API ${data.retCode}: ${data.retMsg}`
      );
    }

    all.push(...data.result.list);

    if (all.length >= data.result.total) break;
  }

  return all;
}
function mentionsSymbol(text, symbol) {
  // Match the complete pair, avoiding matches inside longer identifiers.
  const escaped = symbol.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`(^|[^A-Z0-9])${escaped}($|[^A-Z0-9])`, 'i')
    .test(text);
}
const DELIST_TERMS =
  /\b(delisting|delist|will be delisted|trading pair removal|trading will cease|suspend(?:ed|sion)?\s+(?:spot\s+)?trading|cease trading)\b/i;

const SPOT_TERMS = /\b(spot|trading pair|trading pairs)\b/i;

function findDelistingAnnouncements(symbol, announcements) {
  return announcements
    .filter(item => {
      const text = `${item.title ?? ''} ${item.description ?? ''}`;
      const tags = (item.tags ?? []).join(' ');

      return (
        mentionsSymbol(text, symbol) &&
        DELIST_TERMS.test(text) &&
        (SPOT_TERMS.test(text) || /\bspot\b/i.test(tags))
      );
    })
    .map(item => ({
      title: item.title,
      url: item.url,
      publishedAt: item.publishTime
        ? new Date(Number(item.publishTime)).toISOString()
        : null,
      description: item.description,
    }));
}
function classify(key: string, announcements: unknown[]) {
  const { interval, symbol } = getKeySections(key)
  const notices = findDelistingAnnouncements(
    symbol,
    announcements
  );

  // An official matching announcement is the strongest signal.
  if (notices.length > 0) {
    BybitInstruments[symbol] = undefined
    unsubscribeFromKlines([symbol], interval)
    assetStore.delete(key)
    traderBoy(`item delisted ${key}`)
    return {
      classification: 'DELISTING_ANNOUNCED',
      notices,
    };
  }


  return {
    classification: 'UNKNOWN',
    confirmedDelisted: false,
  };
}

export async function bybitAnnouncement(key: string) {
  const announcements = await getRecentAnnouncements();


  try {
    return classify(key, announcements);

  } catch (error) {
    // An API/network error is UNKNOWN, never "delisted".
    console.error(JSON.stringify({
      key,
      classification: 'CHECK_FAILED',
      error: error.message,
      checkedAt: new Date().toISOString(),
    }));
  }
}