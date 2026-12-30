// The whole game lives in one Redis hash, so reading it costs a single command and is always consistent.
// Upstash Redis over its REST API (no SDK needed). `next dev` without the variables uses memory instead.

const URL_ = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL
const TOKEN = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN
const KEY = 'ws:game3'
const TTL = 60 * 60 * 24 * 14 // leftovers delete themselves two weeks after the last change
const TIMEOUT = 4000

export class StoreNotConfigured extends Error {}

type Row = { result?: unknown; error?: string }
const g = globalThis as typeof globalThis & { __workshopStore?: Map<string, string>; __workshopCounts?: Map<string, number> }
const useMemory = () => {
  if (URL_ && TOKEN) return false
  if (process.env.NODE_ENV === 'production') throw new StoreNotConfigured('Redis variables are missing')
  return true
}
const memory = () => (g.__workshopStore ??= new Map())
const counts = () => (g.__workshopCounts ??= new Map())

async function redis(commands: (string | number)[][], retry = false): Promise<unknown[]> {
  for (let attempt = 0; ; attempt++) {
    try {
      const res = await fetch(`${URL_!.replace(/\/$/, '')}/pipeline`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${TOKEN}`, 'Content-Type': 'application/json' },
        body: JSON.stringify(commands),
        cache: 'no-store',
        signal: AbortSignal.timeout(TIMEOUT),
      })
      if (!res.ok) throw new Error(`Redis request failed (${res.status})`)
      return ((await res.json()) as Row[]).map(r => {
        if (r.error) throw new Error(`Redis: ${r.error}`)
        return r.result
      })
    } catch (e) {
      if (!retry || attempt >= 1) throw e
    }
  }
}

export async function readAll(): Promise<Record<string, string>> {
  if (useMemory()) return Object.fromEntries(memory())
  // HGETALL answers a flat [field, value, ...] list.
  const [flat] = (await redis([['HGETALL', KEY]], true)) as [string[]]
  const out: Record<string, string> = {}
  for (let i = 0; i < (flat?.length ?? 0); i += 2) out[String(flat[i])] = String(flat[i + 1])
  return out
}

export async function setField(field: string, value: string) {
  if (useMemory()) return void memory().set(field, value)
  await redis([['HSET', KEY, field, value]])
}

/** Atomic "set if missing". */
export async function claimField(field: string, value: string): Promise<boolean> {
  if (useMemory()) return memory().has(field) ? false : (memory().set(field, value), true)
  const [r] = await redis([['HSETNX', KEY, field, value], ['EXPIRE', KEY, TTL]])
  return Number(r) === 1
}

// KEYS[1] hash; ARGV: field to compare, expected value, set count, field, value, ..., fields to delete
const SCRIPT = `if (redis.call('HGET', KEYS[1], ARGV[1]) or '') ~= ARGV[2] then return 0 end
local n = tonumber(ARGV[3])
for i = 1, n do redis.call('HSET', KEYS[1], ARGV[2 + i * 2], ARGV[3 + i * 2]) end
for i = 4 + n * 2, #ARGV do redis.call('HDEL', KEYS[1], ARGV[i]) end
return 1`

/** Applies all changes in one step, only if `field` still holds `expected` ('' = does not exist). */
export async function changeIf(field: string, expected: string, set: Record<string, string>, remove: string[] = []): Promise<boolean> {
  if (useMemory()) {
    const m = memory()
    if ((m.get(field) ?? '') !== expected) return false
    Object.entries(set).forEach(([k, v]) => m.set(k, v))
    remove.forEach(k => m.delete(k))
    return true
  }
  const pairs = Object.entries(set)
  const [r] = await redis([['EVAL', SCRIPT, 1, KEY, field, expected, pairs.length, ...pairs.flat(), ...remove], ['EXPIRE', KEY, TTL]])
  return Number(r) === 1
}

/** Counts wrong PINs per address within a window. `add` 0 only reads. */
export async function failures(who: string, add: 0 | 1, windowSeconds: number): Promise<number> {
  const key = `ws:pin:${who}`
  if (useMemory()) {
    const n = (counts().get(key) ?? 0) + add
    counts().set(key, n)
    return n
  }
  const [n] = add ? await redis([['INCR', key], ['EXPIRE', key, windowSeconds]]) : await redis([['GET', key]], true)
  return Number(n ?? 0)
}
