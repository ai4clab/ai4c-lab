import { cookies } from 'next/headers'
import { NextResponse, type NextRequest } from 'next/server'
import { Refused, act, control, join, publicView, tick, view, type Player, type Room } from '../_lib/game'
import { PRACTICE } from '../_lib/practice'
import { BASE_PATH, type PracticeResult } from '../_lib/rules'
import { compare, isAnswer, lookUp } from '../_lib/similarity'
import { StoreNotConfigured, readRoom, writeRoom } from '../_lib/store'

export const dynamic = 'force-dynamic'

const COOKIE = 'hw_player'

const pause = (ms: number) => new Promise(done => setTimeout(done, ms))
const wait = (i: number) => pause(20 + Math.random() * 60 * (i + 1))

/** Reads the room, applies the change and saves it, again from the start if someone else was faster. */
async function change<T>(make: (room: Room, now: number) => T): Promise<T> {
  for (let i = 0; i < 10; i++) {
    const saved = await readRoom()
    const now = Date.now()
    tick(saved.room, now)
    const result = make(saved.room, now)
    if (await writeRoom(saved.room, saved.version)) return result
    await wait(i)
  }
  throw new Error('The room is too busy')
}

/** This browser's cookie, "<player id>.<token>". Read before `change`, whose callback cannot wait. */
const readCookie = async () => (await cookies()).get(COOKIE)?.value ?? ''

/** The player this browser is, if any. */
function known(room: Room, cookie: string): Player | undefined {
  const [id, token] = cookie.split('.')
  return room.players.find(p => p.id === id && p.token === token)
}
function me(room: Room, cookie: string): Player {
  const player = known(room, cookie)
  if (!player) throw new Refused('auth')
  return player
}
async function remember(p: Player) {
  (await cookies()).set(COOKIE, `${p.id}.${p.token}`, {
    httpOnly: true, sameSite: 'strict', secure: process.env.NODE_ENV === 'production', path: BASE_PATH, maxAge: 60 * 60 * 24,
  })
}

async function guarded(run: () => Promise<unknown>) {
  const answer = (body: unknown, status = 200) => NextResponse.json(body, { status, headers: { 'Cache-Control': 'no-store' } })
  try {
    return answer(await run())
  } catch (e) {
    if (e instanceof Refused) return answer({ error: e.message }, e.message === 'auth' ? 401 : 409)
    console.error('[hidden-word]', e)
    return answer({ error: e instanceof StoreNotConfigured ? 'store' : 'server' }, 503)
  }
}

/** `?as=screen` is the big screen: no player, so it only gets the public part. */
export async function GET(req: NextRequest) {
  const screen = req.nextUrl.searchParams.get('as') === 'screen'
  return guarded(async () => {
    const cookie = await readCookie()
    for (let i = 0; i < 10; i++) {
      const { room, version } = await readRoom()
      const now = Date.now()
      const player = screen ? null : me(room, cookie)
      if (!tick(room, now) || (await writeRoom(room, version))) return player ? view(room, player, now) : publicView(room, now)
      await wait(i)
    }
    throw new Error('The room is too busy')
  })
}

export async function POST(req: NextRequest) {
  const screen = req.nextUrl.searchParams.get('as') === 'screen'
  return guarded(async () => {
    const body = await req.json().catch(() => null)
    if (!body || typeof body !== 'object') throw new Refused('invalid')
    if (body.action === 'practice') return practice(String(body.target), String(body.word ?? ''))
    if (screen) {
      return change((room, now) => {
        control(room, body, now)
        return publicView(room, now)
      })
    }
    const cookie = await readCookie()
    if (body.action === 'join') {
      await remember(await change(room => join(room, String(body.name ?? ''), known(room, cookie))))
      return { ok: true }
    }
    return change((room, now) => {
      const player = me(room, cookie)
      act(room, player, body, now)
      return view(room, player, now)
    })
  })
}

function practice(target: string, typed: string): PracticeResult {
  const answer = PRACTICE.find(p => p === target)
  const entry = typed.length <= 30 ? lookUp(typed) : null
  if (!answer) throw new Refused('invalid')
  if (!entry) throw new Refused('unknown')
  const same = isAnswer(entry, answer)
  return { target: answer, word: typed.trim().toLowerCase(), same, ...(same ? { percent: 100, rank: 0 } : compare(entry, answer)) }
}
