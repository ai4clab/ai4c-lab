// Rules and types shared by the server and the browser. Nothing secret here.

export const BASE_PATH = '/stk-7q4xm9vd'
export const SEED_MONEY = 100_000_000
/** Each year at least this share of total assets must be invested. */
export const MIN_INVESTED = 80
/** "50% or more in one stock" is not allowed, so with whole percents the cap is 49. */
export const MAX_PER_STOCK = 49
/** Years with prices and news. The host picks a range of them, one round per year. */
export const FIRST_YEAR = 2000
export const LAST_YEAR = 2021
export const START_DEFAULT = 2010
export const NAME_MAX = 16
export const MAX_PLAYERS = 30
export const TEAMS_MAX = 8
/** News tickets per player for the whole game. The host can give each player a different number. */
export const TICKETS_DEFAULT = 5
export const TICKETS_MAX = 99
/** Seconds an opened news card stays readable in each language. English readers get twice as long. */
export const READ_SECONDS = { ko: 10, en: 20 } as const
/** Added to the reading time, because teammates' phones show the card up to one poll later. */
export const READ_LAG = 2
/** Default length of a round in seconds. 0 = no timer. */
export const ROUND_SECONDS = 600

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
  /** Real price at the start and after each finished year (won for KR, dollars for US). null = not listed yet. */
  prices: (number | null)[]
  /** % change of every finished year. */
  returns: (number | null)[]
  /** Sent only after the identities are revealed (or to the host). */
  realName?: Text
}

/** Who plays together: a team the host made (`team` is its number), or one person alone (`team` 0). */
export type Side = { id: string; name: string; team: number; members: string[] }
export const sideName = (s: Pick<Side, 'name' | 'team'>, lang: Lang) => (s.team === 0 ? s.name : lang === 'ko' ? `${s.team}팀` : `Team ${s.team}`)

export type RankRow = Side & { asset: number; rank: number }

export type PublicState = {
  gameId: string
  phase: Phase
  /** Calendar year of the first round. Lists per year below start there too. */
  start: number
  rounds: number
  /** 0-based round. */
  year: number
  deadline: number | null
  now: number
  stocks: StockView[]
  /** This year's public headline. */
  front: Text | null
  /** One per finished year. */
  recaps: Text[]
  /** People who joined, not teams. */
  playerCount: number
  submittedCount: number
  ranking: RankRow[] | null
}

export type NewsCard = {
  icon: string
  tag: Text
  /** Each language disappears when its reading time is over. */
  text: Partial<Text>
  until: Record<Lang, number>
}

export type PlayerState = PublicState & {
  /** The team (or the person alone). Teammates' phones get exactly the same, except `myName`. */
  me: Side & {
    myName: string
    asset: number
    joinYear: number
    /** Assets at the start and after each finished year. */
    history: number[]
    /** What counts for this year so far. */
    submitted: Alloc | null
    /** Cards bought with tickets this year, oldest first. */
    news: NewsCard[]
    /** News tickets left for the rest of the game. */
    tickets: number
    /** False when this year's cards are all seen. */
    moreNews: boolean
    /** What the team is editing now, shared by its phones. Starts from last year's holdings after price moves. */
    draft: Alloc
    /** Last finished year, per stock. */
    lastResult: { alloc: Alloc; auto: boolean; before: number; after: number } | null
  }
}

export type AdminPlayer = RankRow & {
  joinYear: number
  history: number[]
  submitted: boolean
  /** This year's submission while investing; otherwise what was applied in the finished year. */
  alloc: Alloc | null
  auto: boolean
  ticketsLeft: number
}

export type Person = { id: string; name: string; team: number; online: boolean; accessReleased: boolean }

export type AdminState = PublicState & {
  /** In the order they joined. */
  people: Person[]
  players: AdminPlayer[]
  rankingShown: boolean
  roundSeconds: number
  /** What new players get. */
  tickets: number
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
