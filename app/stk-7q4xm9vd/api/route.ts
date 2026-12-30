import { randomUUID } from 'crypto'
import { cookies } from 'next/headers'
import { NextResponse, type NextRequest } from 'next/server'
import { ADMIN_COOKIE, PLAYER_COOKIE, adminToken, gameEnabled, isAdminToken, pinMatches } from '../_lib/auth'
import { listedIds, simulate, type Simulated } from '../_lib/engine'
import {
  BASE_PATH, FIRST_YEAR, LAST_YEAR, MAX_PLAYERS, MAX_PER_STOCK, NAME_MAX, READ_LAG, READ_SECONDS, ROUND_SECONDS, START_DEFAULT, TEAMS_MAX, TICKETS_DEFAULT, TICKETS_MAX, checkAlloc,
  type AdminPlayer, type AdminState, type Alloc, type Lang, type Phase, type PlayerState, type PublicState, type RankRow, type Scene, type Side,
} from '../_lib/rules'
import { ScenarioLocked, scenarioFor } from '../_lib/scenario'
import { StoreNotConfigured, changeIf, claimField, failures, readAll, setField } from '../_lib/store'

export const dynamic = 'force-dynamic'

type Game = {
  id: string; phase: Phase; deadline: number | null
  /** Calendar year of round 0, and how many rounds (one per year). */
  start: number; rounds: number
  /** 0-based round. */
  year: number
  /** Ranking visible on the players' phones. */
  ranking: boolean
  roundSeconds: number
  /** News tickets for the whole game: what everyone gets, and the players who get a different number. */
  tickets: number
  given: Record<string, number>
  screen: { scene: Scene; year: number }
  /** Goes up when people change sides, so that a submit sent just before cannot land on the old side. */
  rev: number
}
/** One news card and when its ticket was used. */
type Opened = { card: number; at: number }
/** One person. token is null after the host allows them back on another phone. team 0 = plays alone. */
type Player = { name: string; token: string | null; team: number; joinYear: number; joinedAt: number }

/** Investments, news and tickets belong to a side, so teammates share everything. */
type SideInfo = Side & { joinYear: number; joinedAt: number }

// Fields of the game hash. `a`, `w` and `d` are kept per side, the others per person.
const F = {
  game: 'game',
  player: (id: string) => `p:${id}`,
  name: (name: string) => `n:${nameKey(name)}`,
  alloc: (id: string, year: number) => `a:${id}:${year}`,
  news: (id: string, year: number) => `w:${id}:${year}`,
  /** One field per stock, so teammates editing different stocks never undo each other. */
  draft: (id: string, year: number, stock: string) => `d:${id}:${year}:${stock}`,
  seen: (id: string) => `s:${id}`,
}
// Generous on purpose: everyone on the same Wi-Fi shares one address, and the host must not get locked out.
const PIN_TRIES = 60
const PIN_WINDOW = 600
const DEADLINE_GRACE = 2000
const TIMER_MAX = 60 * 60 * 1000

const newGame = (): Game => ({
  id: randomUUID().slice(0, 8), phase: 'lobby', start: START_DEFAULT, rounds: LAST_YEAR - START_DEFAULT + 1, year: 0, deadline: null, ranking: false,
  roundSeconds: ROUND_SECONDS, tickets: TICKETS_DEFAULT, given: {}, rev: 0, screen: { scene: 'main', year: 0 },
})
const nameKey = (name: string) => name.normalize('NFKC').toLowerCase().replace(/\s+/g, '')
const fail = (error: string, status = 400) => NextResponse.json({ error }, { status })

const sideId = (id: string, p: Player) => (p.team ? `t${p.team}` : id)
function groupSides(players: Record<string, Player>) {
  const sides: Record<string, SideInfo> = {}
  for (const [id, p] of Object.entries(players).sort(([, a], [, b]) => a.joinedAt - b.joinedAt)) {
    const key = sideId(id, p)
    // Teams can only be made before the start, so they always play from the first round.
    const side = (sides[key] ??= { id: key, name: p.name, team: p.team, members: [], joinYear: p.team ? 0 : p.joinYear, joinedAt: p.joinedAt })
    side.members.push(p.name)
  }
  return sides
}

async function load() {
  let all = await readAll()
  if (!all[F.game]) {
    await claimField(F.game, JSON.stringify(newGame()))
    all = await readAll()
  }
  const gameRaw = all[F.game]
  const game: Game = JSON.parse(gameRaw)
  const players: Record<string, Player> = {}
  const allocs: Record<string, Record<number, Alloc>> = {}
  const news: Record<string, Record<number, Opened[]>> = {}
  const drafts: Record<string, Record<number, Alloc>> = {}
  const seen: Record<string, number> = {}
  for (const [field, value] of Object.entries(all)) {
    const [kind, id, year, stock] = field.split(':')
    if (kind === 'p') players[id] = JSON.parse(value)
    else if (kind === 'a') (allocs[id] ??= {})[Number(year)] = JSON.parse(value)
    else if (kind === 'w') (news[id] ??= {})[Number(year)] = JSON.parse(value)
    else if (kind === 'd') ((drafts[id] ??= {})[Number(year)] ??= {})[stock] = Number(value)
    else if (kind === 's') seen[id] = Number(value)
  }
  return { fields: Object.keys(all), gameRaw, game, players, sides: groupSides(players), allocs, news, drafts, seen }
}
type Data = Awaited<ReturnType<typeof load>>

const plan = (game: Game) => scenarioFor(game.start, game.rounds)
const finishedYears = (game: Game) => (game.phase === 'result' || game.phase === 'final' ? game.year + 1 : game.year)

function build({ game, players, sides, allocs }: Data, forAdmin: boolean) {
  const finished = finishedYears(game)
  const { stocks, years } = plan(game)
  const sims: Record<string, Simulated> = {}
  for (const [id, p] of Object.entries(sides)) sims[id] = simulate(stocks, p.joinYear, allocs[id] ?? {}, finished)

  const order = Object.entries(sides).sort(([x, a], [y, b]) => sims[y].asset - sims[x].asset || a.joinedAt - b.joinedAt)
  const rows: RankRow[] = []
  order.forEach(([id, p], i) => {
    const asset = sims[id].asset
    const prev = rows[i - 1]
    rows.push({ id, name: p.name, team: p.team, members: p.members, asset, rank: prev && prev.asset === asset ? prev.rank : i + 1 })
  })

  const showNames = forAdmin || game.phase === 'final'
  const pub: PublicState = {
    gameId: game.id,
    phase: game.phase,
    start: game.start,
    rounds: game.rounds,
    year: game.year,
    deadline: game.deadline,
    now: Date.now(),
    stocks: stocks.map(s => ({
      id: s.id, name: s.name, sector: s.sector, region: s.region,
      listed: s.returns[game.year] !== null,
      prices: s.prices.slice(0, finished + 1),
      returns: s.returns.slice(0, finished),
      ...(showNames ? { realName: s.realName } : {}),
    })),
    front: game.phase === 'lobby' ? null : years[game.year].front,
    recaps: years.slice(0, finished).map(y => y.recap),
    playerCount: Object.keys(players).length,
    submittedCount: Object.keys(sides).filter(id => allocs[id]?.[game.year]).length,
    ranking: game.ranking || game.phase === 'final' ? rows : null,
  }
  return { pub, sims, rows, finished }
}

function adminState(data: Data): AdminState {
  const { pub, sims, rows, finished } = build(data, true)
  const investing = data.game.phase === 'invest'
  const players: AdminPlayer[] = rows.map(r => {
    const submitted = data.allocs[r.id]?.[data.game.year]
    const applied = finished > 0 ? sims[r.id].applied[finished - 1] : undefined
    return {
      ...r,
      joinYear: data.sides[r.id].joinYear,
      history: sims[r.id].history,
      submitted: !!submitted,
      alloc: investing ? submitted ?? null : applied?.alloc ?? null,
      auto: !investing && !!applied?.auto,
      ticketsLeft: ticketsLeft(data, r.id),
    }
  })
  const people = Object.entries(data.players).sort(([, a], [, b]) => a.joinedAt - b.joinedAt).map(([id, p]) => ({
    id, name: p.name, team: p.team, online: Date.now() - (data.seen[id] ?? 0) < 25_000, accessReleased: p.token === null,
  }))
  return { ...pub, people, players, rankingShown: data.game.ranking, roundSeconds: data.game.roundSeconds, tickets: data.game.tickets, screen: data.game.screen }
}

const openedNow = (data: Data, id: string) => data.news[id]?.[data.game.year] ?? []

const ticketsUsed = (data: Data, id: string) => Object.values(data.news[id] ?? {}).reduce((n, opened) => n + opened.length, 0)
const ticketsLeft = (data: Data, id: string) => Math.max(0, (data.game.given[id] ?? data.game.tickets) - ticketsUsed(data, id))

/** A card this side has not seen: the one the fewest others hold this year, so that there is something to trade. */
function pickCard(data: Data, id: string): number | null {
  const count = plan(data.game).years[data.game.year].cards.length
  const mine = openedNow(data, id).map(o => o.card)
  const holders = Array<number>(count).fill(0)
  for (const other of Object.keys(data.sides)) for (const o of openedNow(data, other)) holders[o.card]++
  // Ties start at a different card for each side, and move on together, because several may open at the same moment.
  const order = Object.keys(data.sides)
  const start = order.indexOf(id) + data.game.year + mine.length * order.length
  const free = Array.from({ length: count }, (_, k) => (start + k) % count).filter(c => !mine.includes(c))
  return free.length ? free.reduce((best, c) => (holders[c] < holders[best] ? c : best)) : null
}

function openedNews(data: Data, id: string): PlayerState['me']['news'] {
  if (data.game.phase === 'lobby') return []
  return openedNow(data, id).map(({ card, at }) => {
    const { icon, tag, text } = plan(data.game).years[data.game.year].cards[card]
    const until = { ko: at + (READ_SECONDS.ko + READ_LAG) * 1000, en: at + (READ_SECONDS.en + READ_LAG) * 1000 }
    // Both languages are sent while they last, so switching the language switches the news too.
    const readable = (['ko', 'en'] as Lang[]).filter(l => Date.now() < until[l])
    return { icon, tag, until, text: Object.fromEntries(readable.map(l => [l, text[l]])) }
  })
}

function playerState(data: Data, person: string): PlayerState {
  const { pub, sims, finished } = build(data, false)
  const id = sideId(person, data.players[person])
  const { joinYear, joinedAt: _, ...side } = data.sides[id]
  const sim = sims[id]
  const submitted = data.allocs[id]?.[data.game.year]
  return {
    ...pub,
    me: {
      ...side, myName: data.players[person].name, asset: sim.asset, joinYear, history: sim.history,
      submitted: submitted ?? null,
      news: openedNews(data, id),
      tickets: ticketsLeft(data, id),
      moreNews: openedNow(data, id).length < plan(data.game).years[data.game.year].cards.length,
      draft: { ...(submitted ?? sim.carried), ...data.drafts[id]?.[data.game.year] },
      lastResult: sim.applied[finished - 1] ?? null,
    },
  }
}

/** Cookie format: "<player id>.<token>". */
async function currentPlayer(data: Data): Promise<string | null> {
  const [id, token] = ((await cookies()).get(PLAYER_COOKIE)?.value ?? '').split('.')
  const p = id ? data.players[id] : undefined
  return p && p.token && p.token === token ? id : null
}

const isAdmin = async () => isAdminToken((await cookies()).get(ADMIN_COOKIE)?.value)

async function setCookie(name: string, value: string) {
  (await cookies()).set(name, value, {
    httpOnly: true, sameSite: 'strict', secure: process.env.NODE_ENV === 'production', path: BASE_PATH, maxAge: 60 * 60 * 24 * 7,
  })
}

async function guarded(run: () => Promise<NextResponse>) {
  if (!gameEnabled()) return fail('disabled', 404)
  try {
    const res = await run()
    res.headers.set('Cache-Control', 'no-store')
    return res
  } catch (e) {
    console.error('[workshop]', e)
    return fail(e instanceof StoreNotConfigured ? 'store' : e instanceof ScenarioLocked ? 'key' : 'server', 503)
  }
}

export async function GET(req: NextRequest) {
  return guarded(async () => {
    if (req.nextUrl.searchParams.get('role') === 'admin') {
      if (!(await isAdmin())) return fail('auth', 401)
      return NextResponse.json(adminState(await load()))
    }
    const data = await load()
    const id = await currentPlayer(data)
    if (!id) return fail('auth', 401)
    // Only the host's online dot depends on this, so a failure here must not disturb the player.
    if (Date.now() - (data.seen[id] ?? 0) > 12_000) await setField(F.seen(id), String(Date.now())).catch(() => {})
    return NextResponse.json(playerState(data, id))
  })
}

export async function POST(req: NextRequest) {
  return guarded(async () => {
    const body = await req.json().catch(() => null)
    if (!body || typeof body !== 'object') return fail('invalid')
    switch (body.action) {
      case 'login': return login(req, String(body.pin ?? ''))
      case 'join': return join(String(body.name ?? ''))
      case 'submit': return submit(body)
      case 'draft': return saveDraft(body)
      case 'open': return openNews(body)
      default: return (await isAdmin()) ? adminAction(body) : fail('auth', 401)
    }
  })
}

async function login(req: NextRequest, input: string) {
  const ip = (req.headers.get('x-forwarded-for') ?? 'local').split(',')[0].trim()
  if ((await failures(ip, 0, PIN_WINDOW)) >= PIN_TRIES) return fail('locked', 429)
  if (!pinMatches(input)) {
    await failures(ip, 1, PIN_WINDOW)
    return fail('pin', 401)
  }
  await setCookie(ADMIN_COOKIE, adminToken())
  return NextResponse.json({ ok: true })
}

async function join(raw: string) {
  const name = raw.normalize('NFC').replace(/\s+/g, ' ').trim()
  if (!name || Array.from(name).length > NAME_MAX) return fail('name')
  const data = await load()
  const { game, players } = data
  const token = randomUUID()
  const existing = Object.entries(players).find(([, p]) => nameKey(p.name) === nameKey(name))
  if (existing) {
    const [id, p] = existing
    if ((await currentPlayer(data)) === id) return NextResponse.json({ ok: true })
    if (p.token !== null) return fail('taken', 409)
    // Only the first phone to ask gets the released name.
    if (!(await changeIf(F.player(id), JSON.stringify(p), { [F.player(id)]: JSON.stringify({ ...p, token }) }))) return fail('taken', 409)
    await setCookie(PLAYER_COOKIE, `${id}.${token}`)
    return NextResponse.json({ ok: true })
  }

  const joinYear = finishedYears(game)
  if (joinYear >= game.rounds) return fail('over', 409)
  if (Object.keys(players).length >= MAX_PLAYERS) return fail('full', 409)
  const id = randomUUID().slice(0, 8)
  const player: Player = { name, token, team: 0, joinYear, joinedAt: Date.now() }
  // One atomic step: either the name was free and the player now exists, or nothing happened.
  const created = await changeIf(F.name(name), '', {
    [F.name(name)]: id, [F.player(id)]: JSON.stringify(player), [F.seen(id)]: String(Date.now()),
  })
  if (!created) return fail('taken', 409)
  await setCookie(PLAYER_COOKIE, `${id}.${token}`)
  return NextResponse.json({ ok: true })
}

const acceptsInput = (game: Game, year: unknown) =>
  game.phase === 'invest' && year === game.year && !(game.deadline && Date.now() > game.deadline + DEADLINE_GRACE)

/**
 * Saves a side's change in the same step as checking that the round is still open, so nothing can slip in
 * after the host closes it. The host may touch the timer or the big screen meanwhile, hence the retries.
 */
async function playerChange(body: { year?: unknown; gameId?: unknown }, make: (data: Data, side: string) => Record<string, string> | NextResponse) {
  for (let i = 0; i < 5; i++) {
    const data = await load()
    const person = await currentPlayer(data)
    if (!person) return fail('auth', 401)
    if (body.gameId !== data.game.id || !acceptsInput(data.game, body.year)) return fail('closed', 409)
    const set = make(data, sideId(person, data.players[person]))
    if (set instanceof NextResponse) return set
    if (await changeIf(F.game, data.gameRaw, set)) return NextResponse.json(playerState(await load(), person))
  }
  return fail('server', 503)
}

function submit(body: { year?: unknown; gameId?: unknown; alloc?: unknown }) {
  if (!body.alloc || typeof body.alloc !== 'object' || Array.isArray(body.alloc)) return fail('invalid')
  const alloc = body.alloc as Alloc
  return playerChange(body, ({ game }, id) => {
    const listed = listedIds(plan(game).stocks, game.year)
    const broken = checkAlloc(alloc, listed)
    if (broken) return fail(broken)
    return {
      [F.alloc(id, game.year)]: JSON.stringify(Object.fromEntries(Object.entries(alloc).filter(([, v]) => v > 0))),
      ...Object.fromEntries(listed.map(s => [F.draft(id, game.year, s), String(alloc[s] ?? 0)])),
    }
  })
}

/** Shares unsubmitted percentages with the team's other phones. The total is checked only when submitting. */
function saveDraft(body: { year?: unknown; gameId?: unknown; set?: unknown }) {
  if (!body.set || typeof body.set !== 'object' || Array.isArray(body.set)) return fail('invalid')
  const edits = Object.entries(body.set)
  return playerChange(body, ({ game }, id) => {
    const listed = listedIds(plan(game).stocks, game.year)
    if (!edits.every(([s, v]) => listed.includes(s) && Number.isInteger(v) && v >= 0 && v <= MAX_PER_STOCK)) return fail('invalid')
    return Object.fromEntries(edits.map(([s, v]) => [F.draft(id, game.year, s), String(v)]))
  })
}

/** Uses one ticket for one news card. `opened` is how many cards the phone already shows this year. */
function openNews(body: { year?: unknown; gameId?: unknown; opened?: unknown }) {
  return playerChange(body, (data, id) => {
    const mine = openedNow(data, id)
    // A double tap or a repeat after a lost answer must not cost a second ticket.
    if (body.opened !== mine.length) return {}
    if (ticketsLeft(data, id) === 0) return fail('tickets', 409)
    const card = pickCard(data, id)
    if (card === null) return fail('tickets', 409)
    return { [F.news(id, data.game.year)]: JSON.stringify([...mine, { card, at: Date.now() }]) }
  })
}

async function adminAction(body: Record<string, unknown>) {
  const data = await load()
  const { fields, gameRaw, game, players, sides } = data
  // Applied only if the game has not changed since it was read, so two host devices cannot undo each other.
  const done = async (next: Game, set: Record<string, string> = {}, remove: string[] = []) => {
    if (!(await changeIf(F.game, gameRaw, { ...set, [F.game]: JSON.stringify(next) }, remove))) return fail('stale', 409)
    return NextResponse.json(adminState(await load()))
  }
  // Moves name the step they were pressed on, so a double tap or a second host phone cannot skip a year.
  const main = (year: number) => ({ scene: 'main' as Scene, year })
  const invest = (year: number): Game => ({
    ...game, phase: 'invest', year, ranking: false, screen: main(year),
    deadline: game.roundSeconds > 0 ? Date.now() + game.roundSeconds * 1000 : null,
  })
  const drafts = fields.filter(f => f.startsWith('d:'))
  /** Moves one person, or takes them out of the game. A side nobody is left on loses its records. */
  const move = (id: string, p: Player | null) => {
    const { [id]: old, ...others } = players
    const left = sideId(id, old)
    const empty = !Object.hasOwn(groupSides(p ? { ...others, [id]: p } : others), left)
    const { [left]: _, ...given } = game.given
    return done(
      { ...game, rev: game.rev + 1, given: empty ? given : game.given },
      p ? { [F.player(id)]: JSON.stringify(p) } : {},
      [...(empty ? fields.filter(f => /^[awd]:/.test(f) && f.split(':')[1] === left) : []), ...(p ? [] : [F.player(id), F.name(old.name), F.seen(id)])],
    )
  }
  const stale = body.phase !== game.phase || body.year !== game.year

  switch (body.action) {
    case 'next': {
      if (stale) return fail('stale', 409)
      if (game.phase === 'lobby') return done(invest(0))
      if (game.phase === 'invest') {
        return done({ ...game, phase: 'result', deadline: null, ranking: false, screen: { scene: 'stocks', year: game.year } })
      }
      if (game.phase === 'result') {
        return game.year + 1 < game.rounds
          ? done(invest(game.year + 1), {}, drafts)
          : done({ ...game, phase: 'final', deadline: null, screen: main(game.year) })
      }
      return fail('stale', 409)
    }
    case 'back': {
      if (stale) return fail('stale', 409)
      const base = { ...game, deadline: null, ranking: false, screen: main(game.year) }
      if (game.phase === 'final') return done({ ...base, phase: 'result' })
      if (game.phase === 'result') return done({ ...base, phase: 'invest' })
      if (game.phase === 'invest') return done(game.year > 0 ? { ...base, phase: 'result', year: game.year - 1, screen: main(game.year - 1) } : { ...base, phase: 'lobby' })
      return fail('stale', 409)
    }
    case 'years': {
      if (stale || game.phase !== 'lobby') return fail('stale', 409)
      const { start, end } = body
      const isYear = (y: unknown): y is number => typeof y === 'number' && Number.isInteger(y) && y >= FIRST_YEAR && y <= LAST_YEAR
      if (!isYear(start) || !isYear(end) || end < start) return fail('invalid')
      // Anything entered before the host stepped back to the lobby belongs to the old years.
      return done({ ...game, start, rounds: end - start + 1 }, {}, fields.filter(f => /^[awd]:/.test(f)))
    }
    case 'tickets': {
      const { id, count } = body
      if (typeof count !== 'number' || !Number.isInteger(count) || count < 0 || count > TICKETS_MAX) return fail('invalid')
      if (id === undefined) {
        if (game.phase !== 'lobby') return fail('stale', 409)
        const used = Object.keys(sides).filter(p => ticketsUsed(data, p) > 0)
        return done({ ...game, tickets: count, given: Object.fromEntries(used.map(p => [p, count + ticketsUsed(data, p)])) })
      }
      if (typeof id !== 'string' || !Object.hasOwn(sides, id)) return fail('invalid')
      // `count` is what the side has left from now on, so tickets already used come on top.
      return done({ ...game, given: { ...game.given, [id]: count + ticketsUsed(data, id) } })
    }
    case 'timer': {
      if (stale || game.phase !== 'invest') return fail('stale', 409)
      const add = Number(body.seconds)
      if (!Number.isFinite(add)) return fail('invalid')
      if (add <= 0) return done({ ...game, deadline: null })
      const from = Math.max(game.deadline ?? 0, Date.now())
      return done({ ...game, deadline: Math.min(from + add * 1000, Date.now() + TIMER_MAX) })
    }
    case 'round': {
      const seconds = Number(body.seconds)
      if (!Number.isInteger(seconds) || seconds < 0 || seconds * 1000 > TIMER_MAX) return fail('invalid')
      return done({ ...game, roundSeconds: seconds })
    }
    case 'screen': {
      const { scene, year } = body
      if (scene === 'main') return done({ ...game, screen: main(game.year) })
      if ((scene !== 'stocks' && scene !== 'players') || typeof year !== 'number') return fail('invalid')
      if (!Number.isInteger(year) || year < 0 || year >= finishedYears(game)) return fail('invalid')
      return done({ ...game, screen: { scene, year } })
    }
    case 'ranking':
      return done({ ...game, ranking: body.show === true })
    case 'team': {
      const { id, team } = body
      if (typeof id !== 'string' || !Object.hasOwn(players, id)) return fail('invalid')
      if (typeof team !== 'number' || !Number.isInteger(team) || team < 0 || team > TEAMS_MAX) return fail('invalid')
      if (team === players[id].team) return done(game)
      // Once the game runs, a latecomer can only be added to a team that is already playing.
      if (game.phase !== 'lobby' && !Object.hasOwn(sides, `t${team}`)) return fail('invalid')
      return move(id, { ...players[id], team })
    }
    case 'release': {
      const id = String(body.id ?? '')
      if (!Object.hasOwn(players, id)) return fail('invalid')
      return done(game, { [F.player(id)]: JSON.stringify({ ...players[id], token: null }) })
    }
    case 'remove': {
      const id = String(body.id ?? '')
      return Object.hasOwn(players, id) ? move(id, null) : fail('invalid')
    }
    case 'reset': {
      const keep = body.keepPlayers === true
      const next = {
        ...newGame(), start: game.start, rounds: game.rounds, roundSeconds: game.roundSeconds, tickets: game.tickets, given: keep ? game.given : {},
      }
      const set: Record<string, string> = {}
      if (keep) for (const [id, p] of Object.entries(players)) set[F.player(id)] = JSON.stringify({ ...p, joinYear: 0 })
      return done(next, set, fields.filter(f => /^[awd]:/.test(f) || (!keep && /^[pns]:/.test(f))))
    }
    default:
      return fail('invalid')
  }
}
