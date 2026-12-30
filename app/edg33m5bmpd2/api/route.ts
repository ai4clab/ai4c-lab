import { randomInt } from 'crypto'
import { cookies } from 'next/headers'
import { NextResponse, type NextRequest } from 'next/server'
import { Refused, act, createRoom, join, tick, view, type Player, type Room } from '../_lib/game'
import { PRACTICE } from '../_lib/practice'
import { BASE_PATH, type PracticeResult } from '../_lib/rules'
import { compare, isAnswer, lookUp } from '../_lib/similarity'
import { StoreNotConfigured, countRooms, readRoom, writeRoom } from '../_lib/store'

export const dynamic = 'force-dynamic'

const COOKIE = 'hw_player'
const LETTERS = 'ABCDEFGHJKMNPQRSTUVWXYZ' // without I, L and O, which look like other characters
const ROOMS_PER_ADDRESS = 60 // everyone on the same Wi-Fi shares one address

const pause = (ms: number) => new Promise(done => setTimeout(done, ms))
const wait = (i: number) => pause(20 + Math.random() * 60 * (i + 1))

/** Reads the room, applies the change and saves it, again from the start if someone else was faster. */
async function change<T>(code: string, make: (room: Room, now: number) => T): Promise<T> {
  for (let i = 0; i < 10; i++) {
    const saved = await readRoom(code)
    if (!saved) throw new Refused('room')
    const now = Date.now()
    tick(saved.room, now)
    const result = make(saved.room, now)
    if (await writeRoom(saved.room, saved.version)) return result
    await wait(i)
  }
  throw new Error('The room is too busy')
}

/** Cookie format: "<room>.<player id>.<token>". */
const session = () => {
  const [code = '', id = '', token = ''] = (cookies().get(COOKIE)?.value ?? '').split('.')
  return { code, id, token }
}
function me(room: Room): Player {
  const { id, token } = session()
  const player = room.players.find(p => p.id === id && p.token === token)
  if (!player) throw new Refused('auth')
  return player
}
function remember(code: string, p: Player) {
  cookies().set(COOKIE, `${code}.${p.id}.${p.token}`, {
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

export async function GET() {
  return guarded(async () => {
    const { code } = session()
    for (let i = 0; i < 10; i++) {
      const saved = code ? await readRoom(code) : null
      if (!saved) throw new Refused('auth')
      const now = Date.now()
      const player = me(saved.room)
      if (!tick(saved.room, now) || (await writeRoom(saved.room, saved.version))) return view(saved.room, player, now)
      await wait(i)
    }
    throw new Error('The room is too busy')
  })
}

export async function POST(req: NextRequest) {
  return guarded(async () => {
    const body = await req.json().catch(() => null)
    if (!body || typeof body !== 'object') throw new Refused('invalid')
    const name = String(body.name ?? '')
    if (body.action === 'practice') return practice(String(body.target), String(body.word ?? ''))
    if (body.action === 'create') {
      const ip = (req.headers.get('x-forwarded-for') ?? 'local').split(',')[0].trim()
      if ((await countRooms(ip)) > ROOMS_PER_ADDRESS) throw new Refused('busy')
      for (;;) {
        const room = createRoom(Array.from({ length: 4 }, () => LETTERS[randomInt(LETTERS.length)]).join(''), name)
        if (!(await writeRoom(room, 0))) continue
        remember(room.code, room.players[0])
        return { ok: true }
      }
    }
    if (body.action === 'join') {
      const code = String(body.code ?? '').trim().toUpperCase()
      if (!/^[A-Z]{4}$/.test(code)) throw new Refused('room')
      // Someone already in this room (a reload, or the shared link opened again) just comes back.
      if (session().code === code) {
        const saved = await readRoom(code)
        const { id, token } = session()
        if (saved?.room.players.some(p => p.id === id && p.token === token)) return { ok: true }
      }
      remember(code, await change(code, room => join(room, name)))
      return { ok: true }
    }
    return change(session().code, (room, now) => {
      const player = me(room)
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
