'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { BASE_PATH, type PublicState, type State } from '../_lib/rules'
import { useT } from './i18n'

const API = `${BASE_PATH}/api`
const POLL_MS = 1500

/** `screen` talks to the server as the big screen instead of as a player. */
async function request<T>(init?: RequestInit, screen = false): Promise<T> {
  const res = await fetch(screen ? `${API}?as=screen` : API, { ...init, cache: 'no-store', signal: AbortSignal.timeout(10_000) })
  const json = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(json.error ?? 'server')
  return json as T
}
export const post = <T = unknown>(body: Record<string, unknown>, screen = false) =>
  request<T>({ method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }, screen)
export const errorCode = (e: unknown) => (e instanceof Error ? e.message : 'server')

export const stepOf = (s: PublicState) => [s.phase, s.round, s.turn, s.attempt].join('.')

/** Polls the room. `error` is 'auth' when this browser is not a player. */
export function useRoom<S extends PublicState = State>(screen = false) {
  const [state, setState] = useState<S | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [offset, setOffset] = useState(0)
  // Answers can arrive out of order: a poll sent before an action must not overwrite its result.
  const seq = useRef(0)

  const accept = useCallback((s: S) => {
    seq.current++
    setState(s)
    setError(null)
    setOffset(s.now - Date.now())
  }, [])
  const refresh = useCallback(async () => {
    const mine = ++seq.current
    try {
      const s = await request<S>(undefined, screen)
      if (mine === seq.current) accept(s)
    } catch (e) {
      if (mine === seq.current) setError(errorCode(e))
    }
  }, [accept, screen])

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

  return { state, error, offset, accept }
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
export const clock = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`

/** A button that sends an action and shows why it was refused. */
export function useAction(send: (action: string, value?: unknown) => Promise<void>) {
  const { err } = useT()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const run = async (action: string, value?: unknown) => {
    setBusy(true)
    setError('')
    try {
      await send(action, value)
    } catch (e) {
      setError(err(errorCode(e)))
    }
    setBusy(false)
  }
  return { busy, run, error }
}
