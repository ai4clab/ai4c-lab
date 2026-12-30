import { MAX_PER_STOCK, MIN_INVESTED, SEED_MONEY, investedTotal, type Alloc } from './rules'
import type { Stock } from './scenario'

// Assets are never stored. They are always recomputed from the submitted allocations, so moving
// the game forward or back only changes the current year and cannot corrupt anyone's money.

export const listedIds = (stocks: Stock[], year: number) => stocks.filter(s => s.returns[year] !== null).map(s => s.id)

const growth = (stocks: Stock[], id: string, year: number) => 1 + (stocks.find(s => s.id === id)?.returns[year] ?? 0) / 100

function portfolioGrowth(stocks: Stock[], a: Alloc, year: number) {
  let g = (100 - investedTotal(a)) / 100
  for (const [id, pct] of Object.entries(a)) g += (pct / 100) * growth(stocks, id, year)
  return g
}

/** Holdings after a year's price moves, as whole percents of the new total (fractions become cash). */
function drift(stocks: Stock[], a: Alloc, year: number): Alloc {
  const total = portfolioGrowth(stocks, a, year)
  const out: Alloc = {}
  for (const [id, pct] of Object.entries(a)) {
    const v = Math.floor((pct * growth(stocks, id, year)) / total + 1e-9)
    if (v > 0) out[id] = v
  }
  return out
}

/** For players who did not submit: keep the holdings, then fix them just enough to meet both rules. */
export function autoAlloc(stocks: Stock[], base: Alloc, year: number): Alloc {
  const out: Alloc = {}
  const ids = listedIds(stocks, year)
  for (const id of ids) out[id] = Math.min(base[id] ?? 0, MAX_PER_STOCK)
  for (let i = 0; investedTotal(out) < MIN_INVESTED; i++) {
    const id = ids[i % ids.length]
    if (out[id] < MAX_PER_STOCK) out[id]++
  }
  return Object.fromEntries(Object.entries(out).filter(([, v]) => v > 0))
}

export type Simulated = {
  asset: number
  history: number[]
  /** What each finished year actually used, keyed by year. */
  applied: Record<number, { alloc: Alloc; auto: boolean; before: number; after: number }>
  /** Holdings carried into the next year. */
  carried: Alloc
}

/** `finished` = number of years whose results are out. */
export function simulate(stocks: Stock[], joinYear: number, submissions: Record<number, Alloc>, finished: number): Simulated {
  let asset = SEED_MONEY
  let carried: Alloc = {}
  const history = [asset]
  const applied: Simulated['applied'] = {}
  for (let y = joinYear; y < finished; y++) {
    const submitted = submissions[y]
    const alloc = submitted ?? autoAlloc(stocks, carried, y)
    const before = asset
    asset = Math.round(asset * portfolioGrowth(stocks, alloc, y))
    applied[y] = { alloc, auto: !submitted, before, after: asset }
    carried = drift(stocks, alloc, y)
    history.push(asset)
  }
  return { asset, history, applied, carried }
}
