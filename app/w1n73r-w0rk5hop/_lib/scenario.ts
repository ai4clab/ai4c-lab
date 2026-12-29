import { createDecipheriv } from 'crypto'
import type { Text } from './rules'
import { ENCRYPTED } from './scenario.enc'

// Server only. The answers are encrypted (public repository); see scripts/workshop-scenario.mjs.
// Yearly returns are real, from the last trading day of the previous year to the last of the year, in %.
// Korean stocks: compounded daily change rates (splits accounted for, no dividends). US stocks: adjusted
// for splits and dividends, in dollars. Exchange rates are ignored.

export type Stock = {
  id: string
  name: Text
  sector: Text
  region: 'KR' | 'US'
  realName: Text
  /** One per year. null = not listed at the start of that year. */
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
    cache = JSON.parse(Buffer.concat([d.update(raw.subarray(28)), d.final()]).toString('utf8'))
    return cache!
  } catch {
    throw new ScenarioLocked('WORKSHOP_DATA_KEY is missing or wrong')
  }
}
