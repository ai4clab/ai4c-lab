'use client'

import { useRouter } from 'next/navigation'
import { useEffect, useState } from 'react'
import {
  BASE_PATH, FIRST_YEAR, MAX_PER_STOCK, MIN_INVESTED, SEED_MONEY, checkAlloc, investedTotal,
  type Alloc, type PlayerState,
} from '../_lib/rules'
import { clock, errorCode, pct, post, signedWon, tone, useCountdown, useGame, won } from './client'
import { useLang, type Key } from './i18n'
import { Change, LangToggle, Sparkline, StockName } from './parts'

const RULE_TEXT: Record<string, Key> = { min: 'needMore', max: 'tooMuch', over: 'over', invalid: 'errServer' }

export default function Play() {
  const { t, err } = useLang()
  const router = useRouter()
  const { state, error, offset, accept } = useGame<PlayerState>('player')
  const left = useCountdown(state?.deadline, offset)

  useEffect(() => {
    if (error === 'auth') router.replace(BASE_PATH)
  }, [error, router])

  // Bring new results into view, but never move the page while someone is choosing stocks.
  const view = state && state.phase !== 'invest' ? `${state.phase}-${state.year}-${!!state.ranking}` : ''
  useEffect(() => {
    if (view) window.scrollTo({ top: 0, behavior: 'instant' })
  }, [view])

  if (!state) return <p className="ws-loading">{error === 'store' || error === 'key' ? err(error) : t(error && error !== 'auth' ? 'offline' : 'loading')}</p>

  const { me, phase, year } = state
  const gain = (me.asset / SEED_MONEY - 1) * 100
  return (
    <div className="ws-play">
      <header className="ws-top">
        <div className="ws-top-row">
          <span className="ws-top-name">{me.name}</span>
          <LangToggle />
        </div>
        <div className="ws-top-row">
          <div>
            <small>{t('totalAsset')}</small>
            <strong className="ws-num">{won(me.asset)}</strong>
            <span className={`ws-top-gain ${tone(gain)}`}>{pct(gain)}</span>
          </div>
          {phase !== 'lobby' && (
            <div className="ws-top-year">
              <span className="ws-num">{FIRST_YEAR + year}</span>
              {left !== null && <span className={`ws-num ws-timer${left <= 30 ? ' is-low' : ''}`}>{clock(left)}</span>}
            </div>
          )}
        </div>
      </header>
      {error && <p className="ws-offline" role="status">{t('offline')}</p>}
      <div className="ws-body">
        {state.ranking && <Ranking state={state} />}
        {phase === 'lobby' && <Lobby state={state} />}
        {phase === 'invest' && <Invest key={`${state.gameId}-${year}`} state={state} left={left} offset={offset} accept={accept} />}
        {phase === 'result' && <Result state={state} />}
        {phase === 'final' && <Reveal state={state} />}
      </div>
    </div>
  )
}

function Rules() {
  const { t } = useLang()
  return (
    <ol className="ws-rules">
      {(['rule1', 'rule2', 'rule3', 'rule4', 'rule5', 'rule6'] as Key[]).map(k => <li key={k}>{t(k)}</li>)}
    </ol>
  )
}

function Lobby({ state }: { state: PlayerState }) {
  const { t } = useLang()
  return (
    <>
      <section className="ws-card ws-center">
        <p className="ws-big">{t('waitStart')}</p>
        <p className="ws-dim">{t('players')} {state.playerCount}</p>
      </section>
      <section className="ws-card">
        <h2>{t('howTo')}</h2>
        <Rules />
      </section>
    </>
  )
}

function Ranking({ state }: { state: PlayerState }) {
  const { t } = useLang()
  return (
    <section className="ws-card">
      <h2>{t(state.phase === 'final' ? 'finalRanking' : 'ranking')}</h2>
      <ol className="ws-rank">
        {state.ranking!.map(r => (
          <li key={r.id} className={r.id === state.me.id ? 'is-me' : ''}>
            <b className="ws-num">{r.rank}</b>
            <span>{r.name}{r.id === state.me.id && ` (${t('me')})`}</span>
            <span className="ws-num">{won(r.asset)}</span>
          </li>
        ))}
      </ol>
    </section>
  )
}

type InvestProps = { state: PlayerState; left: number | null; offset: number; accept: (s: PlayerState) => void }

function News({ state, offset, accept, closed }: Omit<InvestProps, 'left'> & { closed: boolean }) {
  const { t, tx, lang, err } = useLang()
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const news = state.me.news
  const left = useCountdown(news?.until, offset)
  const readable = !!news && !!left && news.cards.some(c => c.text)

  const open = async () => {
    setBusy(true)
    setError('')
    try {
      accept(await post<PlayerState>({ action: 'open', gameId: state.gameId, year: state.year, lang }))
    } catch (e) {
      setError(err(errorCode(e)))
    }
    setBusy(false)
  }

  return (
    <section className="ws-paper">
      <small>{t('headline')}</small>
      <h2>{state.front && tx(state.front)}</h2>
      <div className="ws-secret">
        <div className="ws-row">
          <h3>{t('secretNews')}</h3>
          {readable && <span className="ws-num ws-read-left">{lang === 'ko' ? `${left}${t('newsLeft')}` : `${left} ${t('newsLeft')}`}</span>}
        </div>
        {!news && (
          <>
            <button type="button" className="ws-btn ws-btn-main" onClick={open} disabled={busy || closed}>{t('openNews')} (2)</button>
            <p className="ws-dim">{t('openHint')}</p>
          </>
        )}
        {news && (
          <ul className="ws-news">
            {news.cards.map(c => (
              <li key={c.tag.en}>
                <span className="ws-news-icon" aria-hidden="true">{c.icon}</span>
                <span>
                  <small>{c.tag.ko} / {c.tag.en}</small>
                  {readable && c.text ? <b>{c.text}</b> : <i aria-hidden="true">████ ███ ██████</i>}
                </span>
              </li>
            ))}
          </ul>
        )}
        {news && !readable && <p className="ws-dim">{t('newsGone')}</p>}
        {error && <p className="ws-error" role="alert">{error}</p>}
      </div>
    </section>
  )
}

const sameAlloc = (a: Alloc, b: Alloc) =>
  Array.from(new Set([...Object.keys(a), ...Object.keys(b)])).every(k => (a[k] ?? 0) === (b[k] ?? 0))

function Invest({ state, left, offset, accept }: InvestProps) {
  const { t, err } = useLang()
  const { me, stocks } = state
  const [alloc, setAlloc] = useState<Alloc>(me.draft)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const closed = left === 0
  const total = investedTotal(alloc)
  const problem = checkAlloc(alloc, stocks.filter(s => s.listed).map(s => s.id))
  const saved = me.submitted && sameAlloc(alloc, me.draft)

  const set = (id: string, value: number) => {
    setError('')
    setAlloc(a => {
      const room = 100 - (investedTotal(a) - (a[id] ?? 0))
      return { ...a, [id]: Math.max(0, Math.min(MAX_PER_STOCK, room, Math.round(value) || 0)) }
    })
  }

  const submit = async () => {
    setBusy(true)
    setError('')
    try {
      accept(await post<PlayerState>({ action: 'submit', gameId: state.gameId, year: state.year, alloc }))
    } catch (e) {
      setError(err(errorCode(e)))
    }
    setBusy(false)
  }

  return (
    <>
      <News state={state} offset={offset} accept={accept} closed={closed} />
      <section className="ws-card">
        <div className="ws-row">
          <h2>{t('portfolio')}</h2>
          <button type="button" className="ws-link" onClick={() => setAlloc({})} disabled={closed}>{t('clear')}</button>
        </div>
        <ul className="ws-stocks">
          {stocks.map(s => {
            const v = alloc[s.id] ?? 0
            const price = s.prices[s.prices.length - 1]
            const name = s.name.en
            return (
              <li key={s.id} className={v > MAX_PER_STOCK ? 'is-over' : v > 0 ? 'is-on' : ''}>
                <StockName stock={s} />
                <Sparkline values={s.prices} />
                <span className="ws-price ws-num">
                  {s.listed && price !== null ? won(price) : ''}
                  <small>{s.returns.length > 0 && s.listed && <Change value={s.returns[s.returns.length - 1]} />}</small>
                </span>
                {s.listed ? (
                  <div className="ws-stepper">
                    <button type="button" aria-label={`${name} −5%`} disabled={closed || v === 0} onClick={() => set(s.id, Math.ceil(v / 5) * 5 - 5)}>−</button>
                    <label>
                      <input
                        inputMode="numeric" aria-label={`${name} %`} value={v} disabled={closed}
                        onFocus={e => e.target.select()} onChange={e => set(s.id, Number(e.target.value.replace(/\D/g, '')))}
                      />%
                    </label>
                    <button type="button" aria-label={`${name} +5%`} disabled={closed || v >= MAX_PER_STOCK || total >= 100} onClick={() => set(s.id, Math.floor(v / 5) * 5 + 5)}>+</button>
                    <span className="ws-num ws-dim">{v > 0 ? won((me.asset * v) / 100) : ''}</span>
                  </div>
                ) : <p className="ws-stepper ws-dim">{t('notListed')}</p>}
              </li>
            )
          })}
        </ul>
      </section>
      <footer className="ws-dock">
        <div className="ws-gauge" aria-hidden="true">
          <i style={{ width: `${total}%` }} className={total >= MIN_INVESTED ? 'is-ok' : ''} />
          <b style={{ left: `${MIN_INVESTED}%` }} />
        </div>
        <div className="ws-row">
          <span className="ws-num ws-dock-sum">{t('invested')} <b>{total}%</b> · {t('cash')} {100 - total}%</span>
          <span className={`ws-dock-note${error || (problem && !closed) ? ' is-bad' : ''}`} role="status">
            {error || (closed ? t('timeUpNote') : problem ? t(RULE_TEXT[problem]) : saved ? t('submittedNote') : '')}
          </span>
        </div>
        <button type="button" className={`ws-btn ${saved ? 'ws-btn-done' : 'ws-btn-main'}`} disabled={busy || closed || !!problem || saved} onClick={submit}>
          {saved ? `✓ ${t('submitted')}` : closed ? t('timeUp') : t(me.submitted ? 'resubmit' : 'submit')}
        </button>
      </footer>
    </>
  )
}

function Result({ state }: { state: PlayerState }) {
  const { t, tx, lang } = useLang()
  const { me, stocks, year } = state
  const r = me.lastResult
  const held = r ? stocks.filter(s => r.alloc[s.id]) : []
  return (
    <>
      <section className="ws-card ws-center">
        <h2>{FIRST_YEAR + year}{t('yearResult')}</h2>
        {r ? (
          <>
            <p className={`ws-huge ws-num ${tone(r.after - r.before)}`}>{pct((r.after / r.before - 1) * 100)}</p>
            <p className={`ws-num ${tone(r.after - r.before)}`}>{signedWon(r.after - r.before)}</p>
            {r.auto && <p className="ws-dim">{t('autoNote')}</p>}
          </>
        ) : <p className="ws-big">{t('joinedLate')}</p>}
        <p className="ws-dim">{t('waitNext')}</p>
      </section>
      {r && (
        <section className="ws-card">
          <table className="ws-table">
            <thead><tr><th>{t('stock')}</th><th>{t('weight')}</th><th>{t('change')}</th><th>{t('profit')}</th></tr></thead>
            <tbody>
              {held.map(s => {
                const ret = s.returns[year] ?? 0
                const profit = (r.before * r.alloc[s.id] * ret) / 10_000
                return (
                  <tr key={s.id}>
                    <td>{tx(s.name)}</td><td>{r.alloc[s.id]}%</td><td className={tone(ret)}>{pct(ret)}</td>
                    <td className={tone(profit)}>{signedWon(profit)}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </section>
      )}
      <section className="ws-card">
        <p lang={lang}>{state.recaps[year] && tx(state.recaps[year])}</p>
        <h2 className="ws-gap">{t('allStocks')}</h2>
        <ul className="ws-list">
          {[...stocks].sort((a, b) => (b.returns[year] ?? -999) - (a.returns[year] ?? -999)).map(s => (
            <li key={s.id}><StockName stock={s} /><span className="ws-num"><Change value={s.returns[year]} /></span></li>
          ))}
        </ul>
      </section>
    </>
  )
}

function Reveal({ state }: { state: PlayerState }) {
  const { t, tx } = useLang()
  return (
    <section className="ws-card">
      <h2>{t('reveal')}</h2>
      <ul className="ws-list">
        {state.stocks.map(s => (
          <li key={s.id}>
            <span className="ws-stock-name"><b>{s.realName && tx(s.realName)}</b><small>{tx(s.name)}</small></span>
            <span className="ws-num"><Change value={((s.prices[s.prices.length - 1] ?? 10_000) / 10_000 - 1) * 100} /></span>
          </li>
        ))}
      </ul>
    </section>
  )
}
