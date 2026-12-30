import { createDecipheriv } from 'crypto'
import { FIRST_YEAR, type Text } from './rules'
import { ENCRYPTED } from './scenario.enc'

// Server only. The answers are encrypted (public repository); see scripts/workshop-scenario.mjs.
// Prices are real closing prices of the last trading day of each year, 1999 to 2021. After a split they stay on
// the basis of the game's first year (a 50-for-1 split does not turn 2,500,000 into 50,000), so prices always
// match the returns.
// Dividends and exchange rates are ignored. Korean stocks are in won, US stocks in dollars.

export type Stock = {
  id: string
  name: Text
  sector: Text
  region: 'KR' | 'US'
  realName: Text
  /** Year-end prices: just before the first year, then one per year. null = not listed yet. */
  prices: (number | null)[]
  /** The same closes as quoted on the day, before any later split. */
  actual: (number | null)[]
  /** % change per year, worked out from `prices`. null = could not be bought that year. */
  returns: (number | null)[]
}
export type Card = { icon: string; tag: Text; text: Text }
/**
 * `front` is public. Players open `cards` one by one with tickets, each for a short time.
 * `recap` comes with the results.
 */
export type Year = { front: Text; cards: Card[]; recap: Text }

export class ScenarioLocked extends Error {}

let cache: { stocks: Stock[]; years: Year[] } | null = null

/** All years. Decrypted on first use, never at import time: a missing key must not break the site's build. */
function scenario() {
  if (cache) return cache
  try {
    const raw = Buffer.from(ENCRYPTED, 'base64')
    const d = createDecipheriv('aes-256-gcm', Buffer.from((process.env.WORKSHOP_DATA_KEY ?? '').trim(), 'hex'), raw.subarray(0, 12))
    d.setAuthTag(raw.subarray(12, 28))
    const data = JSON.parse(Buffer.concat([d.update(raw.subarray(28)), d.final()]).toString('utf8')) as { stocks: Stock[]; years: Year[] }
    for (const s of data.stocks) {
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

/** The part of the scenario one game uses. Round 0 is `start`, and prices[0] is the close just before it. */
export function scenarioFor(start: number, rounds: number) {
  const { stocks, years } = scenario()
  const from = start - FIRST_YEAR
  return {
    years: years.slice(from, from + rounds),
    stocks: stocks.map(s => {
      const prices = s.prices.slice(from, from + rounds + 1)
      const first = prices.findIndex(p => p !== null)
      const basis = first < 0 ? 1 : s.actual[from + first]! / prices[first]!
      const digits = s.region === 'KR' ? 1 : 100
      return {
        ...s,
        prices: prices.map(p => (p === null ? null : Math.round(p * basis * digits) / digits)),
        returns: s.returns.slice(from, from + rounds),
      }
    }).filter(s => s.returns.some(r => r !== null)),
  }
}
