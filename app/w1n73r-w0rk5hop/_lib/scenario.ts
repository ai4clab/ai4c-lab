import { createDecipheriv } from 'crypto'
import { WON_PER_DOLLAR, type Text } from './rules'
import { ENCRYPTED } from './scenario.enc'

// Server only. The answers are encrypted (public repository); see scripts/workshop-scenario.mjs.
// Prices are real closing prices of the last trading day of each year, 2009 to 2021. After a split they stay on
// the 2009 basis (a 50-for-1 split does not turn 2,500,000 into 50,000), so the chart always matches the return.
// Dividends are ignored. US prices are stored in dollars and turned into won at a fixed rate when loaded.

export type Stock = {
  id: string
  name: Text
  sector: Text
  region: 'KR' | 'US'
  realName: Text
  /** Year-end prices in won: the start of the game, then one per year. null = not listed yet. */
  prices: (number | null)[]
  /** % change per year, worked out from `prices`. null = could not be bought that year. */
  returns: (number | null)[]
}
export type Card = { icon: string; tag: Text; text: Text }
/**
 * `front` is public. Each player gets only some of the `cards`, for a short time.
 * `recap` comes with the results.
 */
export type Year = { front: Text; cards: Card[]; recap: Text }

export class ScenarioLocked extends Error {}

let cache: { stocks: Stock[]; years: Year[] } | null = null

/** Decrypted on first use, never at import time: a missing key must not break the site's build. */
export function scenario() {
  if (cache) return cache
  try {
    const raw = Buffer.from(ENCRYPTED, 'base64')
    const d = createDecipheriv('aes-256-gcm', Buffer.from((process.env.WORKSHOP_DATA_KEY ?? '').trim(), 'hex'), raw.subarray(0, 12))
    d.setAuthTag(raw.subarray(12, 28))
    const data = JSON.parse(Buffer.concat([d.update(raw.subarray(28)), d.final()]).toString('utf8')) as { stocks: Stock[]; years: Year[] }
    for (const s of data.stocks) {
      if (s.region === 'US') s.prices = s.prices.map(p => (p === null ? null : Math.round(p * WON_PER_DOLLAR)))
      s.returns = s.prices.slice(1).map((after, y) => {
        const before = s.prices[y]
        return before === null || after === null ? null : Math.round((after / before - 1) * 1000) / 10
      })
    }
    cache = data
    return cache
  } catch {
    throw new ScenarioLocked('WORKSHOP_DATA_KEY is missing or wrong')
  }
}
