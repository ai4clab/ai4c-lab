import { randomUUID } from 'crypto'
import { cookies } from 'next/headers'
import { NextResponse, type NextRequest } from 'next/server'
import { ADMIN_COOKIE, PLAYER_COOKIE, adminToken, gameEnabled, isAdminToken, pinMatches } from '../_lib/auth'
import { listedIds, simulate, type Simulated } from '../_lib/engine'
import {
  BASE_PATH, CARDS_PER_PLAYER, MAX_PLAYERS, NAME_MAX, READ_SECONDS, ROUND_SECONDS, YEAR_COUNT, checkAlloc,
  type AdminPlayer, type AdminState, type Alloc, type Lang, type Phase, type PlayerState, type PublicState, type RankRow, type Scene,
} from '../_lib/rules'
import { ScenarioLocked, scenario } from '../_lib/scenario'
import { StoreNotConfigured, changeIf, claimField, failures, readAll, setField } from '../_lib/store'

export const dynamic = 'force-dynamic'

type Game = {
  id: string; phase: Phase; year: number; deadline: number | null
  /** Ranking visible on the players' phones. */
  ranking: boolean
  roundSeconds: number
  screen: { scene: Scene; year: number }
}
type Opened = { cards: number[]; until: number; lang: Lang }
/** token is null after the host allows the player to come back on another phone. */
type Player = { name: string; token: string | null; joinYear: number; joinedAt: number }

// Fields of the game hash.
const F = {
  game: 'game',
  player: (id: string) => `p:${id}`,
  name: (name: string) => `n:${nameKey(name)}`,
  alloc: (id: string, year: number) => `a:${id}:${year}`,
  news: (id: string, year: number) => `w:${id}:${year}`,
  seen: (id: string) => `s:${id}`,
}
// Generous on purpose: everyone on the same Wi-Fi shares one address, and the host must not get locked out.
const PIN_TRIES = 60
const PIN_WINDOW = 600
const DEADLINE_GRACE = 2000
const TIMER_MAX = 60 * 60 * 1000

const newGame = (): Game => ({
  id: randomUUID().slice(0, 8), phase: 'lobby', year: 0, deadline: null, ranking: false,
  roundSeconds: ROUND_SECONDS, screen: { scene: 'main', year: 0 },
})
const nameKey = (name: string) => name.normalize('NFKC').toLowerCase().replace(/\s+/g, '')
const fail = (error: string, status = 400) => NextResponse.json({ error }, { status })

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
  const news: Record<string, Record<number, Opened>> = {}
  const seen: Record<string, number> = {}
  for (const [field, value] of Object.entries(all)) {
    const [kind, id, year] = field.split(':')
    if (kind === 'p') players[id] = JSON.parse(value)
    else if (kind === 'a') (allocs[id] ??= {})[Number(year)] = JSON.parse(value)
    else if (kind === 'w') (news[id] ??= {})[Number(year)] = JSON.parse(value)
    else if (kind === 's') seen[id] = Number(value)
  }
  return { fields: Object.keys(all), gameRaw, game, players, allocs, news, seen }
}
type Data = Awaited<ReturnType<typeof load>>

const finishedYears = (game: Game) => (game.phase === 'result' || game.phase === 'final' ? game.year + 1 : game.year)

function build({ game, players, allocs }: Data, forAdmin: boolean) {
  const finished = finishedYears(game)
  const sims: Record<string, Simulated> = {}
  for (const [id, p] of Object.entries(players)) sims[id] = simulate(p.joinYear, allocs[id] ?? {}, finished)

  const order = Object.entries(players).sort(([x, a], [y, b]) => sims[y].asset - sims[x].asset || a.joinedAt - b.joinedAt)
  const rows: RankRow[] = []
  order.forEach(([id, p], i) => {
    const asset = sims[id].asset
    const prev = rows[i - 1]
    rows.push({ id, name: p.name, asset, rank: prev && prev.asset === asset ? prev.rank : i + 1 })
  })

  const { stocks, years } = scenario()
  const showNames = forAdmin || game.phase === 'final'
  const pub: PublicState = {
    gameId: game.id,
    phase: game.phase,
    year: game.year,
    deadline: game.deadline,
    now: Date.now(),
    stocks: stocks.map(s => {
      const prices: (number | null)[] = [s.returns[0] === null ? null : 10_000]
      for (let y = 0; y < finished; y++) {
        const r = s.returns[y]
        const last = prices[prices.length - 1]
        // A stock listed later starts at 10,000 when it first becomes available.
        prices.push(r === null || last === null ? (y + 1 < YEAR_COUNT && s.returns[y + 1] !== null ? 10_000 : null) : last * (1 + r / 100))
      }
      return {
        id: s.id, name: s.name, sector: s.sector, region: s.region,
        listed: s.returns[game.year] !== null,
        prices: prices.map(p => (p === null ? null : Math.round(p))),
        returns: s.returns.slice(0, finished),
        ...(showNames ? { realName: s.realName } : {}),
      }
    }),
    front: game.phase === 'lobby' ? null : years[game.year].front,
    recaps: years.slice(0, finished).map(y => y.recap),
    playerCount: rows.length,
    submittedCount: Object.keys(players).filter(id => allocs[id]?.[game.year]).length,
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
      joinYear: data.players[r.id].joinYear,
      history: sims[r.id].history,
      online: Date.now() - (data.seen[r.id] ?? 0) < 25_000,
      submitted: !!submitted,
      alloc: investing ? submitted ?? null : applied?.alloc ?? null,
      auto: !investing && !!applied?.auto,
      accessReleased: data.players[r.id].token === null,
    }
  })
  return { ...pub, players, rankingShown: data.game.ranking, roundSeconds: data.game.roundSeconds, screen: data.game.screen }
}

/** Neighbours in joining order hold different cards, and every card is held by someone from 5 players up. */
function dealCards(data: Data, id: string): number[] {
  const order = Object.entries(data.players).sort(([, a], [, b]) => a.joinedAt - b.joinedAt).map(([pid]) => pid)
  const i = order.indexOf(id)
  const count = scenario().years[data.game.year].cards.length
  const first = (i + data.game.year) % count
  const step = 1 + (Math.floor(i / count) % (count - 1))
  return Array.from({ length: CARDS_PER_PLAYER }, (_, k) => (first + k * step) % count)
}

function openedNews(data: Data, id: string): PlayerState['me']['news'] {
  const o = data.news[id]?.[data.game.year]
  if (!o || data.game.phase === 'lobby') return null
  const readable = Date.now() < o.until
  return {
    until: o.until,
    cards: o.cards.map(c => {
      const { icon, tag, text } = scenario().years[data.game.year].cards[c]
      return { icon, tag, text: readable ? text[o.lang] : null }
    }),
  }
}

function playerState(data: Data, id: string): PlayerState {
  const { pub, sims, finished } = build(data, false)
  const p = data.players[id]
  const sim = sims[id]
  const submitted = data.allocs[id]?.[data.game.year]
  return {
    ...pub,
    me: {
      id, name: p.name, asset: sim.asset, joinYear: p.joinYear, history: sim.history,
      submitted: !!submitted,
      news: openedNews(data, id),
      draft: submitted ?? sim.carried,
      lastResult: sim.applied[finished - 1] ?? null,
    },
  }
}

/** Cookie format: "<player id>.<token>". */
function currentPlayer(data: Data): string | null {
  const [id, token] = (cookies().get(PLAYER_COOKIE)?.value ?? '').split('.')
  const p = id ? data.players[id] : undefined
  return p && p.token && p.token === token ? id : null
}

const isAdmin = () => isAdminToken(cookies().get(ADMIN_COOKIE)?.value)

function setCookie(name: string, value: string) {
  cookies().set(name, value, {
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
      if (!isAdmin()) return fail('auth', 401)
      return NextResponse.json(adminState(await load()))
    }
    const data = await load()
    const id = currentPlayer(data)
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
      case 'open': return openCards(body)
      default: return isAdmin() ? adminAction(body) : fail('auth', 401)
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
  setCookie(ADMIN_COOKIE, adminToken())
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
    if (currentPlayer(data) === id) return NextResponse.json({ ok: true })
    if (p.token !== null) return fail('taken', 409)
    // Only the first phone to ask gets the released name.
    if (!(await changeIf(F.player(id), JSON.stringify(p), { [F.player(id)]: JSON.stringify({ ...p, token }) }))) return fail('taken', 409)
    setCookie(PLAYER_COOKIE, `${id}.${token}`)
    return NextResponse.json({ ok: true })
  }

  const joinYear = finishedYears(game)
  if (joinYear >= YEAR_COUNT) return fail('over', 409)
  if (Object.keys(players).length >= MAX_PLAYERS) return fail('full', 409)
  const id = randomUUID().slice(0, 8)
  const player: Player = { name, token, joinYear, joinedAt: Date.now() }
  // One atomic step: either the name was free and the player now exists, or nothing happened.
  const created = await changeIf(F.name(name), '', {
    [F.name(name)]: id, [F.player(id)]: JSON.stringify(player), [F.seen(id)]: String(Date.now()),
  })
  if (!created) return fail('taken', 409)
  setCookie(PLAYER_COOKIE, `${id}.${token}`)
  return NextResponse.json({ ok: true })
}

const acceptsInput = (game: Game, year: unknown) =>
  game.phase === 'invest' && year === game.year && !(game.deadline && Date.now() > game.deadline + DEADLINE_GRACE)

/**
 * Saves a player's change in the same step as checking that the round is still open, so nothing can slip in
 * after the host closes it. The host may touch the timer or the big screen meanwhile, hence the retries.
 */
async function playerChange(body: { year?: unknown; gameId?: unknown }, make: (data: Data, id: string) => Record<string, string> | NextResponse) {
  for (let i = 0; i < 5; i++) {
    const data = await load()
    const id = currentPlayer(data)
    if (!id) return fail('auth', 401)
    if (body.gameId !== data.game.id || !acceptsInput(data.game, body.year)) return fail('closed', 409)
    const set = make(data, id)
    if (set instanceof NextResponse) return set
    if (await changeIf(F.game, data.gameRaw, set)) return NextResponse.json(playerState(await load(), id))
  }
  return fail('server', 503)
}

function submit(body: { year?: unknown; gameId?: unknown; alloc?: unknown }) {
  if (!body.alloc || typeof body.alloc !== 'object' || Array.isArray(body.alloc)) return fail('invalid')
  const alloc = body.alloc as Alloc
  return playerChange(body, ({ game }, id) => {
    const broken = checkAlloc(alloc, listedIds(game.year))
    if (broken) return fail(broken)
    return { [F.alloc(id, game.year)]: JSON.stringify(Object.fromEntries(Object.entries(alloc).filter(([, v]) => v > 0))) }
  })
}

function openCards(body: { year?: unknown; gameId?: unknown; lang?: unknown }) {
  const lang: Lang = body.lang === 'en' ? 'en' : 'ko'
  return playerChange(body, (data, id) => {
    // Only the first opening counts, so reloading the page does not restart the clock.
    if (data.news[id]?.[data.game.year]) return {}
    const opened: Opened = { cards: dealCards(data, id), until: Date.now() + READ_SECONDS[lang] * 1000, lang }
    return { [F.news(id, data.game.year)]: JSON.stringify(opened) }
  })
}

async function adminAction(body: Record<string, unknown>) {
  const { fields, gameRaw, game, players } = await load()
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
  const stale = body.phase !== game.phase || body.year !== game.year

  switch (body.action) {
    case 'next': {
      if (stale) return fail('stale', 409)
      if (game.phase === 'lobby') return done(invest(0))
      if (game.phase === 'invest') {
        return done({ ...game, phase: 'result', deadline: null, ranking: false, screen: { scene: 'stocks', year: game.year } })
      }
      if (game.phase === 'result') {
        return game.year + 1 < YEAR_COUNT
          ? done(invest(game.year + 1))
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
    case 'release': {
      const id = String(body.id ?? '')
      if (!players[id]) return fail('invalid')
      return done(game, { [F.player(id)]: JSON.stringify({ ...players[id], token: null }) })
    }
    case 'remove': {
      const id = String(body.id ?? '')
      if (!players[id]) return fail('invalid')
      return done(game, {}, [F.name(players[id].name), ...fields.filter(f => !f.startsWith('n:') && f.split(':')[1] === id)])
    }
    case 'reset': {
      const next = { ...newGame(), roundSeconds: game.roundSeconds }
      const keep = body.keepPlayers === true
      const set: Record<string, string> = {}
      if (keep) for (const [id, p] of Object.entries(players)) set[F.player(id)] = JSON.stringify({ ...p, joinYear: 0 })
      return done(next, set, fields.filter(f => /^[aw]:/.test(f) || (!keep && /^[pns]:/.test(f))))
    }
    default:
      return fail('invalid')
  }
}
