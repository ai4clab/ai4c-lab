import type { Practice } from './practice'
import type { Word } from './words'

export const BASE_PATH = '/edg33m5bmpd2'
export const MIN_PLAYERS = 2
export const MAX_PLAYERS = 6
export const NAME_MAX = 12
export const WORD_MAX = 30
export const ROUNDS = 2
export const ATTEMPTS = 3
export const MAX_TRIES = 10
export const STOP_AT = 95
export const ENVELOPES = 8
export const ENVELOPE_WORDS = 5
/** Choices for the lowest similarity a hint may have. 0 = no limit, the original rule. */
export const FLOORS = [0, 50, 60, 70]
export const DEFAULT_FLOOR = 60
export const SECONDS = { envelope: 40, word: 40, hint: 120, guess: 30, result: 10, turnEnd: 15 }
/** Seconds left after the big screen closes a step early: enough for phones to send a word that is still being typed. */
export const CLOSE_IN = 5

export const points = (round: number, attempt: number) => (attempt + 1) * (round + 1)

export type Phase = 'lobby' | 'envelope' | 'word' | 'hint' | 'guess' | 'result' | 'final'
export type Try = { word: string; percent: number }
/** auto: the game gave the hint because the presenter had none, or none above the limit. */
export type Hint = Try & { auto: boolean }
export type Answer = { id: string; word: string | null; correct: boolean }
export type Attempt = { hint: Hint; answers: Answer[] }
export type Turn = { round: number; presenter: string; word: Word; attempts: Attempt[] }

export type PlayerView = {
  id: string; name: string; score: number; host: boolean
  envelope: number | null
  /** Has done what the current phase asks for. */
  ready: boolean
}
/** What everyone may see. The big screen gets exactly this, so nothing secret may ever be added here. */
export type PublicState = {
  phase: Phase; round: number; turn: number; attempt: number
  deadline: number | null; now: number
  /** Time left in ms while the game is paused. */
  paused: number | null
  floor: number
  players: PlayerView[]
  /** Player ids in presenting order. */
  order: string[]
  presenter: string | null
  /** This turn's finished attempts, then the open hint while guessing. */
  attempts: Attempt[]
  hint: Hint | null
  /** How many words the presenter has tried for the open hint. */
  tried: number
  /** The hidden word, once the turn is over. */
  answer: Word | null
  history: Turn[]
}
export type State = PublicState & {
  me: {
    id: string; words: Word[]; picks: (string | null)[]; used: string[]
    guess: string | null
    /** Only for the presenter. */
    secret: Word | null; tries: Try[]
  }
}
export type PracticeResult = { target: Practice; word: string; percent: number; rank: number; same: boolean }
