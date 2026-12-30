// There is one room for everybody. It is one Redis hash: its state as JSON (s) and a version (v), so two changes at once cannot undo each other.
// Upstash Redis over its REST API (no SDK needed). `next dev` without the variables uses memory instead.
import { emptyRoom, type Room } from './game'

const URL_ = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL
const TOKEN = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN
const KEY = 'hw:room'
const TTL = 60 * 60 * 3 // the room empties itself three hours after the last change

export class StoreNotConfigured extends Error {}

type Saved = { room: Room; version: number }
const g = globalThis as typeof globalThis & { __hiddenWordRoom?: { s: string; v: number } }
const useMemory = () => {
  if (URL_ && TOKEN) return false
  if (process.env.NODE_ENV === 'production') throw new StoreNotConfigured('Redis variables are missing')
  return true
}

async function redis(commands: (string | number)[][]): Promise<unknown[]> {
  const res = await fetch(`${URL_!.replace(/\/$/, '')}/pipeline`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${TOKEN}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(commands),
    cache: 'no-store',
    signal: AbortSignal.timeout(4000),
  })
  if (!res.ok) throw new Error(`Redis request failed (${res.status})`)
  return ((await res.json()) as { result?: unknown; error?: string }[]).map(r => {
    if (r.error) throw new Error(`Redis: ${r.error}`)
    return r.result
  })
}

/** The room, or a new empty one (version 0) if nobody has used it lately. */
export async function readRoom(): Promise<Saved> {
  let s: string | null | undefined, v: string | number | null | undefined
  if (useMemory()) ({ s, v } = g.__hiddenWordRoom ?? { s: null, v: 0 })
  else [[s, v]] = (await redis([['HMGET', KEY, 's', 'v']])) as [[string | null, string | null]]
  return s ? { room: JSON.parse(s), version: Number(v) } : { room: emptyRoom(), version: 0 }
}

// KEYS[1] room; ARGV: expected version ('0' = must not exist), new version, state, lifetime
const SCRIPT = `if (redis.call('HGET', KEYS[1], 'v') or '0') ~= ARGV[1] then return 0 end
redis.call('HSET', KEYS[1], 'v', ARGV[2], 's', ARGV[3])
redis.call('EXPIRE', KEYS[1], ARGV[4])
return 1`

/** Saves only if nobody changed the room since `version` was read. Version 0 creates it. */
export async function writeRoom(room: Room, version: number): Promise<boolean> {
  const s = JSON.stringify(room)
  if (useMemory()) {
    if ((g.__hiddenWordRoom?.v ?? 0) !== version) return false
    g.__hiddenWordRoom = { s, v: version + 1 }
    return true
  }
  const [r] = await redis([['EVAL', SCRIPT, 1, KEY, String(version), String(version + 1), s, TTL]])
  return Number(r) === 1
}
