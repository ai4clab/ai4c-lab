import { randomInt, randomUUID } from 'crypto'
import {
  ATTEMPTS, CLOSE_IN, DEFAULT_FLOOR, ENVELOPES, ENVELOPE_WORDS, FLOORS, MAX_PLAYERS, MAX_TRIES, MIN_PLAYERS, NAME_MAX, ROUNDS, SECONDS, STOP_AT, WORD_MAX, points,
  type Attempt, type Hint, type Phase, type PublicState, type State, type Try, type Turn,
} from './rules'
import { compare, givesAway, isAnswer, lookUp, strongHint } from './similarity'
import { HIDDEN, TOPICS, type Word } from './words'

export type Player = {
  id: string; token: string; name: string; score: number
  envelope: number | null
  /** The hidden word of each round. */
  picks: (string | null)[]
}
export type Room = {
  host: string; players: Player[]; floor: number
  phase: Phase; round: number; turn: number; attempt: number; deadline: number | null
  /** Time left in ms while paused; the deadline is null then. */
  paused: number | null
  envelopes: string[][]; order: string[]
  tries: Try[]; hint: Hint | null; guesses: Record<string, string>
  attempts: Attempt[]; history: Turn[]
  /** Words dealt in earlier games, so a rematch brings new ones. */
  dealt: string[]
}

/** A refused action. The message is a code that the page translates. */
export class Refused extends Error {}
const refuse = (code: string): never => { throw new Refused(code) }

const GRACE = 1500
const wordOf = (en: string): Word => HIDDEN.find(w => w.en === en)!

function shuffle<T>(list: readonly T[]): T[] {
  const out = [...list]
  for (let i = out.length - 1; i > 0; i--) {
    const j = randomInt(i + 1)
    ;[out[i], out[j]] = [out[j], out[i]]
  }
  return out
}

/** Every envelope mixes different topics, and no word is dealt twice. */
function dealEnvelopes(dealt: string[]): string[][] {
  const taken = new Set(dealt)
  return Array.from({ length: ENVELOPES }, () => {
    const words: string[] = []
    for (const topic of shuffle(TOPICS)) {
      const free = topic.filter(w => !taken.has(w.en))
      if (!free.length) continue
      const word = free[randomInt(free.length)].en
      taken.add(word)
      words.push(word)
      if (words.length === ENVELOPE_WORDS) break
    }
    return words
  })
}

function cleanName(raw: string) {
  const name = raw.normalize('NFC').replace(/\s+/g, ' ').trim()
  return name && Array.from(name).length <= NAME_MAX ? name : refuse('name')
}
const newPlayer = (name: string): Player => ({ id: randomUUID().slice(0, 8), token: randomUUID(), name: cleanName(name), score: 0, envelope: null, picks: [] })

export const emptyRoom = (): Room => ({
  host: '', players: [], floor: DEFAULT_FLOOR, phase: 'lobby', round: 0, turn: 0, attempt: 0, deadline: null, paused: null,
  envelopes: [], order: [], tries: [], hint: null, guesses: {}, attempts: [], history: [], dealt: [],
})

/** `known` is the player this browser already is: they come back, with the new name if the game has not started. */
export function join(room: Room, name: string, known?: Player): Player {
  if (known && room.phase !== 'lobby') return known
  const player = newPlayer(name)
  const key = (n: string) => n.normalize('NFKC').toLowerCase().replace(/\s/g, '')
  if (room.phase !== 'lobby') refuse('started')
  if (room.players.some(p => p !== known && key(p.name) === key(player.name))) refuse('taken')
  if (known) {
    known.name = player.name
    return known
  }
  if (room.players.length >= MAX_PLAYERS) refuse('full')
  if (!room.players.length) room.host = player.id
  room.players.push(player)
  return player
}

const presenterOf = (room: Room) => room.players.find(p => p.id === room.order[room.turn])
const secretOf = (room: Room) => presenterOf(room)!.picks[room.round]!
const usedHints = (room: Room) => room.attempts.map(a => a.hint.word)

function go(room: Room, phase: Phase, now: number, seconds: number | null) {
  room.phase = phase
  room.paused = null
  room.deadline = seconds === null ? null : now + seconds * 1000
}

function startRound(room: Room, round: number, now: number) {
  Object.assign(room, { round, turn: 0, order: shuffle(room.players.map(p => p.id)) })
  go(room, 'word', now, SECONDS.word)
}
function startAttempt(room: Room, attempt: number, now: number) {
  Object.assign(room, { attempt, tries: [], hint: null, guesses: {} })
  if (attempt === 0) room.attempts = []
  go(room, 'hint', now, SECONDS.hint)
}

function finishHint(room: Room, now: number) {
  const best = room.tries.reduce<Try | null>((a, b) => (a && a.percent >= b.percent ? a : b), null)
  if (best && best.percent >= room.floor) room.hint = { ...best, auto: false }
  else {
    const word = strongHint(secretOf(room), usedHints(room))
    room.hint = { word: word.replace(/_/g, ' '), percent: compare(word, secretOf(room)).percent, auto: true }
  }
  go(room, 'guess', now, SECONDS.guess)
}

function finishGuess(room: Room, now: number) {
  const presenter = presenterOf(room)!
  const secret = secretOf(room)
  const answers = room.players.filter(p => p !== presenter).map(p => {
    const word = room.guesses[p.id] ?? null
    return { id: p.id, word, correct: word !== null && isAnswer(lookUp(word) ?? '', secret) }
  })
  const winners = answers.filter(a => a.correct).map(a => a.id)
  for (const p of winners.length ? room.players.filter(x => winners.includes(x.id)) : [presenter]) p.score += points(room.round, room.attempt)
  room.attempts.push({ hint: room.hint!, answers })
  const over = turnOver(room)
  if (over) room.history.push({ round: room.round, presenter: presenter.id, word: wordOf(secret), attempts: room.attempts })
  go(room, 'result', now, over ? SECONDS.turnEnd : SECONDS.result)
}

/** During a result: is this presenter's turn finished? */
const turnOver = (room: Room) => room.attempts[room.attempts.length - 1].answers.some(a => a.correct) || room.attempt + 1 >= ATTEMPTS

function afterResult(room: Room, now: number) {
  if (!turnOver(room)) return startAttempt(room, room.attempt + 1, now)
  if (room.turn + 1 < room.order.length) {
    room.turn++
    return startAttempt(room, 0, now)
  }
  if (room.round + 1 < ROUNDS) return startRound(room, room.round + 1, now)
  go(room, 'final', now, null)
}

function finishEnvelopes(room: Room, now: number) {
  const free = shuffle(room.envelopes.map((_, i) => i).filter(i => !room.players.some(p => p.envelope === i)))
  for (const p of room.players) p.envelope ??= free.pop()!
  startRound(room, 0, now)
}

const choices = (room: Room, p: Player) => (p.envelope === null ? [] : room.envelopes[p.envelope]).filter(w => !p.picks.slice(0, room.round).includes(w))
function finishWords(room: Room, now: number) {
  for (const p of room.players) p.picks[room.round] ??= shuffle(choices(room, p))[0]
  startAttempt(room, 0, now)
}

/** Moves on if the time of the current phase is up. There is no server clock: every request calls this first. */
export function tick(room: Room, now: number): boolean {
  if (room.deadline === null || now < room.deadline + (room.phase === 'result' ? 0 : GRACE)) return false
  const end: Partial<Record<Phase, (room: Room, now: number) => void>> = {
    envelope: finishEnvelopes, word: finishWords, hint: finishHint, guess: finishGuess, result: afterResult,
  }
  end[room.phase]!(room, now)
  return true
}

export type Action = { action: string; phase?: unknown; value?: unknown; step?: unknown }
/** Names the exact step an action belongs to, so that a late or repeated tap cannot hit the next one. */
export const stepOf = (r: { phase: Phase; round: number; turn: number; attempt: number }) => [r.phase, r.round, r.turn, r.attempt].join('.')

export function act(room: Room, me: Player, body: Action, now: number) {
  const { action, value } = body
  if (action === 'leave') {
    if (room.phase !== 'lobby' && room.phase !== 'final') refuse('playing')
    return remove(room, me.id)
  }
  if (body.step !== stepOf(room)) refuse('late')
  const during = (phase: Phase) => room.phase === phase || refuse('late')
  if (HOST_ACTIONS.includes(action)) {
    if (room.host !== me.id || (action === 'kick' && value === me.id)) refuse('invalid')
    if (action === 'again') during('final')
    return manage(room, action, value, now)
  }
  if (room.paused !== null) refuse('paused')

  switch (action) {
    case 'envelope': {
      during('envelope')
      const i = Number(value)
      if (!Number.isInteger(i) || !room.envelopes[i]) refuse('invalid')
      if (me.envelope !== null) refuse('late')
      if (room.players.some(p => p.envelope === i)) refuse('envelope')
      me.envelope = i
      if (room.players.every(p => p.envelope !== null)) finishEnvelopes(room, now)
      return
    }
    case 'word':
      during('word')
      if (!choices(room, me).includes(String(value))) refuse('invalid')
      me.picks[room.round] = String(value)
      if (room.players.every(p => p.picks[room.round])) finishWords(room, now)
      return
    case 'try': {
      during('hint')
      if (presenterOf(room) !== me) refuse('invalid')
      const text = typed(value)
      const entry = lookUp(text) ?? refuse('unknown')
      const secret = secretOf(room)
      if (givesAway(entry, secret)) refuse('answer')
      if ([...room.tries.map(t => t.word), ...usedHints(room)].some(w => lookUp(w) === entry)) refuse('repeat')
      const { percent } = compare(entry, secret)
      room.tries.push({ word: text, percent })
      if (percent >= STOP_AT || room.tries.length >= MAX_TRIES) finishHint(room, now)
      return
    }
    case 'guess': {
      during('guess')
      if (presenterOf(room) === me || room.guesses[me.id]) refuse('late')
      const text = typed(value)
      if (!lookUp(text)) refuse('unknown')
      room.guesses[me.id] = text
      if (Object.keys(room.guesses).length === room.players.length - 1) finishGuess(room, now)
      return
    }
    default:
      refuse('invalid')
  }
}

/** What the first player may also do from a phone, so that a game works without the big screen. */
const HOST_ACTIONS = ['floor', 'kick', 'start', 'next', 'again']

/** The buttons of the big screen. It is not a player and never learns anything secret. */
export function control(room: Room, body: Action, now: number) {
  if (body.step !== stepOf(room)) refuse('late')
  manage(room, body.action, body.value, now)
}

function manage(room: Room, action: string, value: unknown, now: number) {
  const during = (phase: Phase) => room.phase === phase || refuse('late')
  switch (action) {
    case 'floor':
      during('lobby')
      if (!FLOORS.includes(Number(value))) refuse('invalid')
      room.floor = Number(value)
      return
    case 'kick':
      during('lobby')
      return remove(room, String(value))
    case 'start': {
      during('lobby')
      if (room.players.length < MIN_PLAYERS) refuse('few')
      // Enough words for several rematches; after that, old ones may return.
      if (room.dealt.length + ENVELOPES * ENVELOPE_WORDS > HIDDEN.length * 0.8) room.dealt = []
      room.envelopes = dealEnvelopes(room.dealt)
      room.dealt.push(...room.envelopes.flat())
      return go(room, 'envelope', now, SECONDS.envelope)
    }
    case 'next':
      during('result')
      return afterResult(room, now)
    case 'pause':
      if (room.deadline === null) return
      room.paused = Math.max(1000, room.deadline - now)
      room.deadline = null
      return
    case 'resume':
      if (room.paused === null) return
      room.deadline = now + room.paused
      room.paused = null
      return
    case 'close':
      if (room.deadline === null) refuse('late')
      room.deadline = Math.min(room.deadline!, now + CLOSE_IN * 1000)
      return
    // Back to the lobby with the same players: after a game, or in the middle of one that got stuck.
    case 'again':
      for (const p of room.players) Object.assign(p, { score: 0, envelope: null, picks: [] })
      Object.assign(room, { round: 0, turn: 0, attempt: 0, order: [], tries: [], hint: null, guesses: {}, attempts: [], history: [], envelopes: [] })
      return go(room, 'lobby', now, null)
    default:
      refuse('invalid')
  }
}

function typed(value: unknown) {
  const text = String(value ?? '').normalize('NFKC').toLowerCase().replace(/\s+/g, ' ').trim()
  return text && text.length <= WORD_MAX ? text : refuse('unknown')
}

function remove(room: Room, id: string) {
  room.players = room.players.filter(p => p.id !== id)
  if (room.host === id && room.players[0]) room.host = room.players[0].id
}

const presenterNow = (room: Room) => (room.phase === 'hint' || room.phase === 'guess' || room.phase === 'result' ? presenterOf(room)! : null)

/** What everyone may see, the big screen included. Everything secret is left out here, not hidden in the page. */
export function publicView(room: Room, now: number): PublicState {
  const { phase } = room
  const presenter = presenterNow(room)
  const ready = (p: Player) =>
    phase === 'envelope' ? p.envelope !== null : phase === 'word' ? !!p.picks[room.round] : phase === 'guess' ? !!room.guesses[p.id] : false
  return {
    phase, round: room.round, turn: room.turn, attempt: room.attempt, deadline: room.deadline, now, paused: room.paused, floor: room.floor,
    players: room.players.map(p => ({ id: p.id, name: p.name, score: p.score, host: p.id === room.host, envelope: p.envelope, ready: ready(p) })),
    order: room.order,
    presenter: presenter?.id ?? null,
    attempts: presenter ? room.attempts : [],
    hint: phase === 'guess' ? room.hint : null,
    tried: phase === 'hint' ? room.tries.length : 0,
    answer: phase === 'result' && turnOver(room) ? wordOf(secretOf(room)) : null,
    history: room.history,
  }
}

/** What one player may see: the public part and their own words. */
export function view(room: Room, me: Player, now: number): State {
  const { phase } = room
  const presenting = presenterNow(room) === me
  return {
    ...publicView(room, now),
    me: {
      id: me.id,
      words: me.envelope === null ? [] : room.envelopes[me.envelope].map(wordOf),
      picks: me.picks,
      used: me.picks.slice(0, room.round).filter((w): w is string => !!w),
      guess: phase === 'guess' ? room.guesses[me.id] ?? null : null,
      secret: presenting ? wordOf(secretOf(room)) : null,
      tries: presenting && (phase === 'hint' || phase === 'guess') ? room.tries : [],
    },
  }
}
