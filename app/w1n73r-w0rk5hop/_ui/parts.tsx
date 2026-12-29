'use client'

import { useState, type FormEvent } from 'react'
import type { StockView } from '../_lib/rules'
import { errorCode, pct, post, tone } from './client'
import { useLang } from './i18n'

export function LangToggle() {
  const { lang, setLang } = useLang()
  return (
    <div className="ws-lang" role="group" aria-label="Language">
      <button type="button" aria-pressed={lang === 'ko'} onClick={() => setLang('ko')}>한국어</button>
      <button type="button" aria-pressed={lang === 'en'} onClick={() => setLang('en')}>English</button>
    </div>
  )
}

export function Change({ value }: { value: number | null | undefined }) {
  if (value === null || value === undefined) return <span className="ws-dim">–</span>
  return <span className={tone(value)}>{value > 0 ? '▲' : value < 0 ? '▼' : ''} {pct(value)}</span>
}

export function Sparkline({ values }: { values: (number | null)[] }) {
  const pts = values.map((v, i) => [i, v] as const).filter((p): p is readonly [number, number] => p[1] !== null)
  if (pts.length < 2) return <span className="ws-spark" />
  const ys = pts.map(p => p[1])
  const lo = Math.min(...ys)
  const span = Math.max(...ys) - lo || 1
  const x0 = pts[0][0]
  const w = pts[pts.length - 1][0] - x0
  const d = pts.map(([x, y], i) => `${i ? 'L' : 'M'}${(((x - x0) / w) * 56 + 2).toFixed(1)} ${(22 - ((y - lo) / span) * 20).toFixed(1)}`).join('')
  return (
    <svg className="ws-spark" viewBox="0 0 60 24" aria-hidden="true">
      <path d={d} fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinejoin="round" strokeLinecap="round" />
    </svg>
  )
}

export function StockName({ stock }: { stock: StockView }) {
  const { t, tx } = useLang()
  return (
    <span className="ws-stock-name">
      <b>{tx(stock.name)}</b>
      <small>{t(stock.region)} · {tx(stock.sector)}</small>
    </span>
  )
}

export function PinForm({ onDone }: { onDone: () => void }) {
  const { t, err } = useLang()
  const [pin, setPin] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setBusy(true)
    setError('')
    try {
      await post({ action: 'login', pin })
      onDone()
    } catch (x) {
      setError(err(errorCode(x)))
    }
    setBusy(false)
  }
  return (
    <form className="ws-form" onSubmit={submit}>
      <label htmlFor="ws-pin">{t('pinLabel')}</label>
      <input id="ws-pin" type="password" autoComplete="off" value={pin} onChange={e => setPin(e.target.value)} autoFocus />
      {error && <p className="ws-error" role="alert">{error}</p>}
      <button className="ws-btn ws-btn-main" disabled={busy || !pin}>{t('enter')}</button>
    </form>
  )
}
