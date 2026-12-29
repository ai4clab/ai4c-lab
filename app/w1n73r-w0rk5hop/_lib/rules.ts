// Rules and types shared by the server and the browser. Nothing secret here.

export const BASE_PATH = '/w1n73r-w0rk5hop'
export const SEED_MONEY = 10_000_000
/** Each year at least this share of total assets must be invested. */
export const MIN_INVESTED = 80
/** "50% or more in one stock" is not allowed, so with whole percents the cap is 49. */
export const MAX_PER_STOCK = 49
export const FIRST_YEAR = 2010
export const YEAR_COUNT = 12
export const NAME_MAX = 16
export const MAX_PLAYERS = 30
export const CARDS_PER_PLAYER = 2
/** Seconds an opened news card stays readable. English readers get twice as long. */
export const READ_SECONDS = { ko: 20, en: 40 } as const
/** Default length of a round in seconds. 0 = no timer. */
export const ROUND_SECONDS = 180

export type Lang = 'ko' | 'en'
export type Text = Record<Lang, string>
export type Phase = 'lobby' | 'invest' | 'result' | 'final'
/** What the big screen shows. 'main' follows the phase: join QR, countdown, or the final podium. */
export type Scene = 'main' | 'stocks' | 'players'
/** stock id -> whole percent of total assets. The rest is cash. */
export type Alloc = Record<string, number>

export type StockView = {
  id: string
  name: Text
  sector: Text
  region: 'KR' | 'US'
  /** Can be bought in the current year. */
  listed: boolean
  /** Virtual price (10,000 at the start) at the start and after each finished year. null = not listed yet. */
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
  /** In the language it was opened with. Gone once the reading time is over. */
  text: string | null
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
    news: { cards: NewsCard[]; until: number } | null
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

export const investedTotal = (a: Alloc) => Object.values(a).reduce((s, v) => s + v, 0)

export type RuleError = 'min' | 'max' | 'over' | 'invalid'

export function checkAlloc(a: Alloc, allowed: string[]): RuleError | null {
  for (const [id, v] of Object.entries(a)) {
    if (!allowed.includes(id) || !Number.isInteger(v) || v < 0) return 'invalid'
    if (v > MAX_PER_STOCK) return 'max'
  }
  const total = investedTotal(a)
  if (total > 100) return 'over'
  if (total < MIN_INVESTED) return 'min'
  return null
}
