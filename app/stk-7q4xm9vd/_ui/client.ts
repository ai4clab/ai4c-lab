'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { BASE_PATH, type PublicState } from '../_lib/rules'

const API = `${BASE_PATH}/api`
const POLL_MS = 2000

export class ApiError extends Error {}

async function request<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, { ...init, cache: 'no-store', signal: AbortSignal.timeout(10_000) })
  const json = await res.json().catch(() => ({}))
  if (!res.ok) throw new ApiError(json.error ?? 'server')
  return json as T
}

export const post = <T = unknown>(body: Record<string, unknown>) =>
  request<T>(API, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })

export const errorCode = (e: unknown) => (e instanceof ApiError ? e.message : 'server')

/** Polls the game. `error` is 'auth' when this browser is not (or no longer) signed in. */
export function useGame<T extends PublicState>(role: 'player' | 'admin') {
  const [state, setState] = useState<T | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [offset, setOffset] = useState(0)
  // Answers can arrive out of order: a poll sent before an action must not overwrite its result.
  const seq = useRef(0)

  const accept = useCallback((s: T) => {
    seq.current++
    setState(s)
    setError(null)
    setOffset(s.now - Date.now())
  }, [])

  const refresh = useCallback(async () => {
    const mine = ++seq.current
    try {
      const s = await request<T>(`${API}?role=${role}`)
      if (mine === seq.current) accept(s)
    } catch (e) {
      if (mine === seq.current) setError(errorCode(e))
    }
  }, [role, accept])

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>
    let stopped = false
    const loop = async () => {
      if (document.visibilityState === 'visible') await refresh()
      if (!stopped) timer = setTimeout(loop, POLL_MS)
    }
    loop()
    const onVisible = () => { if (document.visibilityState === 'visible') refresh() }
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      stopped = true
      clearTimeout(timer)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [refresh])

  return { state, error, offset, accept, refresh }
}

/** Seconds until a server time, updated live. null when there is no target. */
export function useCountdown(target: number | null | undefined, offset: number) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    if (!target) return
    setNow(Date.now())
    const id = setInterval(() => setNow(Date.now()), 250)
    return () => clearInterval(id)
  }, [target])
  return target ? Math.max(0, Math.ceil((target - now - offset) / 1000)) : null
}

export const won = (n: number) => `₩${Math.round(n).toLocaleString('en-US')}`
/** Stock prices keep their own currency. */
export const priceText = (n: number, region: 'KR' | 'US') =>
  region === 'KR' ? won(n) : `$${n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
/** % change since a stock could first be bought. */
export function totalChange(prices: (number | null)[]) {
  const first = prices.find((p): p is number => p !== null)
  const last = prices[prices.length - 1]
  return first && last ? (last / first - 1) * 100 : null
}
export const signedWon = (n: number) => `${n > 0 ? '+' : n < 0 ? '−' : ''}${won(Math.abs(n))}`
export const pct = (n: number) => `${n > 0 ? '+' : n < 0 ? '−' : ''}${Math.abs(n).toLocaleString('en-US', { minimumFractionDigits: 1, maximumFractionDigits: 1 })}%`
export const tone = (n: number) => (n > 0 ? 'ws-up' : n < 0 ? 'ws-down' : '')
export const clock = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
