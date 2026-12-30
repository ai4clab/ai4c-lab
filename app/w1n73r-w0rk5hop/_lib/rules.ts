// Rules and types shared by the server and the browser. Nothing secret here.

export const BASE_PATH = '/w1n73r-w0rk5hop'
export const SEED_MONEY = 100_000_000
/** Fixed for the whole game: real dollar prices keep their digits and sums stay easy. */
export const WON_PER_DOLLAR = 1000
/** Each year at least this share of total assets must be invested. */
export const MIN_INVESTED = 80
/** One stock must stay below this share of total assets. */
export const STOCK_LIMIT = 50
/** Longest number of shares that can be typed. */
export const SHARE_DIGITS = 7
export const FIRST_YEAR = 2010
export const YEAR_COUNT = 12
export const NAME_MAX = 16
export const MAX_PLAYERS = 30
/** Seconds an opened news card stays readable in each language. English readers get twice as long. */
export const READ_SECONDS = { ko: 10, en: 20 } as const
/** Default length of a round in seconds. 0 = no timer. */
export const ROUND_SECONDS = 180

export type Lang = 'ko' | 'en'
export type Text = Record<Lang, string>
export type Phase = 'lobby' | 'invest' | 'result' | 'final'
/** What the big screen shows. 'main' follows the phase: join QR, countdown, or the final podium. */
export type Scene = 'main' | 'stocks' | 'players'
/** stock id -> number of shares. The rest is cash. */
export type Alloc = Record<string, number>

export type StockView = {
  id: string
  name: Text
  sector: Text
  region: 'KR' | 'US'
  /** Can be bought in the current year. */
  listed: boolean
  /** Real price in won at the start and after each finished year. null = not listed yet. */
  prices: (number | null)[]
  /** % change of every finished year. */
  returns: (number | null)[]
  /** Sent only after the identities are revealed (or to the host). */
  realName?: Text
}

export type RankRow = { id: string; name: string; asset: number; rank: number }

export type PublicState = {
  gameId: string
  phase: Phase
  /** 0-based round. */
  year: number
  deadline: number | null
  now: number
  stocks: StockView[]
  /** This year's public headline. */
  front: Text | null
  /** One per finished year. */
  recaps: Text[]
  playerCount: number
  submittedCount: number
  ranking: RankRow[] | null
}

export type NewsCard = {
  icon: string
  tag: Text
  /** Each language disappears when its reading time is over. */
  text: Partial<Text>
}

export type PlayerState = PublicState & {
  me: {
    id: string
    name: string
    asset: number
    joinYear: number
    /** Assets at the start and after each finished year. */
    history: number[]
    submitted: boolean
    /** null = not opened yet this year. */
    news: { cards: NewsCard[]; until: Record<Lang, number> } | null
    /** Starting point for this year's editor: what was submitted, or last year's holdings after price moves. */
    draft: Alloc
    /** Last finished year, per stock. */
    lastResult: { alloc: Alloc; auto: boolean; before: number; after: number } | null
  }
}

export type AdminPlayer = RankRow & {
  joinYear: number
  history: number[]
  online: boolean
  submitted: boolean
  /** This year's submission while investing; otherwise what was applied in the finished year. */
  alloc: Alloc | null
  auto: boolean
  accessReleased: boolean
}

export type AdminState = PublicState & {
  players: AdminPlayer[]
  rankingShown: boolean
  roundSeconds: number
  screen: { scene: Scene; year: number }
}

/** stock id -> price of one share in won. Only stocks that can be bought. */
export type Prices = Record<string, number>

export const investedTotal = (a: Alloc, prices: Prices) =>
  Object.entries(a).reduce((sum, [id, n]) => sum + n * (prices[id] ?? 0), 0)

export const overLimit = (value: number, asset: number) => value * 100 >= asset * STOCK_LIMIT
export const enoughInvested = (total: number, asset: number) => total * 100 >= asset * MIN_INVESTED

export type RuleError = 'min' | 'max' | 'over' | 'invalid'

export function checkAlloc(a: Alloc, prices: Prices, asset: number): RuleError | null {
  for (const [id, n] of Object.entries(a)) {
    if (!Object.prototype.hasOwnProperty.call(prices, id) || !Number.isSafeInteger(n) || n < 0) return 'invalid'
    if (n > 0 && overLimit(n * prices[id], asset)) return 'max'
  }
  const total = investedTotal(a, prices)
  if (total > asset) return 'over'
  return enoughInvested(total, asset) ? null : 'min'
}
