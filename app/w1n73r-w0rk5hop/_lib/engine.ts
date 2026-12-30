import { SEED_MONEY, enoughInvested, investedTotal, MIN_INVESTED, STOCK_LIMIT, type Alloc, type Prices } from './rules'
import { scenario } from './scenario'

// Assets are never stored. They are always recomputed from the submitted shares, so moving
// the game forward or back only changes the current year and cannot corrupt anyone's money.
// Prices and share counts are whole numbers, so every sum is exact.

/** Prices of the stocks that can be bought in `year`: at its start, or at its end with `after`. */
export function pricesOf(year: number, after = false): Prices {
  const listed = scenario().stocks.filter(s => s.returns[year] !== null)
  return Object.fromEntries(listed.map(s => [s.id, s.prices[after ? year + 1 : year]!]))
}

/** For players who did not submit: keep the shares, then sell or buy just enough to meet both rules. */
export function autoAlloc(base: Alloc, prices: Prices, asset: number): Alloc {
  const ids = Object.keys(prices).sort((a, b) => prices[a] - prices[b])
  const most = (id: string) => Math.max(0, Math.ceil((asset * STOCK_LIMIT) / 100 / prices[id]) - 1)
  const out: Alloc = {}
  for (const id of ids) out[id] = Math.min(base[id] ?? 0, most(id))
  const missing = () => Math.max(0, (asset * MIN_INVESTED) / 100 - investedTotal(out, prices))
  // Spread what is missing over all stocks, then close the small gap left by whole shares, cheapest first.
  const each = missing() / ids.length
  for (const id of ids) out[id] = Math.min(most(id), out[id] + Math.floor(each / prices[id]))
  for (const id of ids) {
    if (enoughInvested(investedTotal(out, prices), asset)) break
    const affordable = Math.floor((asset - investedTotal(out, prices)) / prices[id])
    out[id] += Math.min(most(id) - out[id], affordable, Math.ceil(missing() / prices[id]))
  }
  return Object.fromEntries(Object.entries(out).filter(([, n]) => n > 0))
}

export type Simulated = {
  asset: number
  history: number[]
  /** What each finished year actually used, keyed by year. */
  applied: Record<number, { alloc: Alloc; auto: boolean; before: number; after: number }>
  /** Shares carried into the next year. */
  carried: Alloc
}

/** `finished` = number of years whose results are out. */
export function simulate(joinYear: number, submissions: Record<number, Alloc>, finished: number): Simulated {
  let asset = SEED_MONEY
  let carried: Alloc = {}
  const history = [asset]
  const applied: Simulated['applied'] = {}
  for (let y = joinYear; y < finished; y++) {
    const submitted = submissions[y]
    const before = asset
    const prices = pricesOf(y)
    const alloc = submitted ?? autoAlloc(carried, prices, before)
    asset = before - investedTotal(alloc, prices) + investedTotal(alloc, pricesOf(y, true))
    applied[y] = { alloc, auto: !submitted, before, after: asset }
    carried = alloc
    history.push(asset)
  }
  return { asset, history, applied, carried }
}
