'use client'

import { useRouter } from 'next/navigation'
import { useEffect, useRef, useState } from 'react'
import {
  BASE_PATH, MAX_PER_STOCK, MIN_INVESTED, READ_SECONDS, SEED_MONEY, checkAlloc, investedTotal, sideName,
  type Alloc, type NewsCard, type PlayerState,
} from '../_lib/rules'
import { clock, errorCode, pct, post, priceText, signedWon, tone, totalChange, useCountdown, useGame, won } from './client'
import { useLang, type Key } from './i18n'
import { Change, LangToggle, StockName } from './parts'

const RULE_TEXT: Record<string, Key> = { min: 'needMore', max: 'tooMuch', over: 'over', invalid: 'errServer' }

export default function Play() {
  const { t, err, lang } = useLang()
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
          <div className="ws-top-money">
            <small>{me.myName} · {me.team > 0 && `${sideName(me, lang)} `}{t('totalAsset')}</small>
            <p><strong className="ws-num">{won(me.asset)}</strong> <span className={`ws-top-gain ws-num ${tone(gain)}`}>{pct(gain)}</span> <span className="ws-top-tickets">{t('tickets')} <b className="ws-num">{me.tickets}</b></span></p>
          </div>
          <div className="ws-top-side">
            <LangToggle />
            {phase !== 'lobby' && (
              <p className="ws-num">
                {state.start + year}
                {left !== null && <b className={`ws-timer${left <= 30 ? ' is-low' : ''}`}>{clock(left)}</b>}
              </p>
            )}
          </div>
        </div>
      </header>
      {error && <p className="ws-offline" role="status">{t('offline')}</p>}
      <div className="ws-body">
        {state.ranking && <Ranking state={state} />}
        {phase === 'lobby' && <Lobby state={state} />}
        {phase === 'invest' && <Invest key={`${state.gameId}-${year}-${me.id}`} state={state} left={left} offset={offset} accept={accept} />}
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
      {(['rule1', 'rule2', 'rule3', 'rule4', 'rule5', 'rule6', 'rule7'] as Key[]).map(k => <li key={k}>{t(k)}</li>)}
    </ol>
  )
}

function Lobby({ state }: { state: PlayerState }) {
  const { t, lang } = useLang()
  const { me } = state
  return (
    <>
      <section className="ws-card ws-center">
        <p className="ws-big">{t('waitStart')}</p>
        <p className="ws-dim ws-num">{state.start} → {state.start + state.rounds - 1} · {state.rounds} {t('rounds')} · {t('players')} {state.playerCount}</p>
      </section>
      <section className="ws-card ws-center">
        <h2>{t('yourTeam')}</h2>
        {me.team > 0 ? (
          <>
            <p className="ws-huge">{sideName(me, lang)}</p>
            <p>{me.members.join(' · ')}</p>
          </>
        ) : <p className="ws-dim">{t('noTeam')}</p>}
      </section>
      <section className="ws-card">
        <h2>{t('howTo')}</h2>
        <Rules />
      </section>
    </>
  )
}

function Ranking({ state }: { state: PlayerState }) {
  const { t, lang } = useLang()
  return (
    <section className="ws-card">
      <h2>{t(state.phase === 'final' ? 'finalRanking' : 'ranking')}</h2>
      <ol className="ws-rank">
        {state.ranking!.map(r => (
          <li key={r.id} className={r.id === state.me.id ? 'is-me' : ''}>
            <b className="ws-num">{r.rank}</b>
            <span>{sideName(r, lang)}{r.id === state.me.id && ` (${t(r.team ? 'yourTeam' : 'me')})`}{r.team > 0 && <small className="ws-dim ws-members">{r.members.join(' · ')}</small>}</span>
            <span className="ws-num">{won(r.asset)}</span>
          </li>
        ))}
      </ol>
    </section>
  )
}

type InvestProps = { state: PlayerState; left: number | null; offset: number; accept: (s: PlayerState) => void }

function Card({ card, offset }: { card: NewsCard; offset: number }) {
  const { t, tx, lang } = useLang()
  const left = Math.min(useCountdown(card.until[lang], offset) ?? 0, READ_SECONDS[lang])
  const text = left ? card.text[lang] : undefined
  if (!text) return <li className="is-seen"><span className="ws-news-icon" aria-hidden="true">{card.icon}</span><span><b>{tx(card.tag)}</b> <small>{t('newsGone')}</small></span></li>
  return (
    <li>
      <span className="ws-news-icon" aria-hidden="true">{card.icon}</span>
      <b>{text}</b>
      <span className="ws-num ws-read-left">{lang === 'ko' ? `${left}${t('newsLeft')}` : `${left} ${t('newsLeft')}`}</span>
    </li>
  )
}

function News({ state, offset, accept, closed }: Omit<InvestProps, 'left'> & { closed: boolean }) {
  const { t, tx, err } = useLang()
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [asking, setAsking] = useState(false)
  const { news, tickets, moreNews } = state.me

  const open = async () => {
    setBusy(true)
    setError('')
    try {
      accept(await post<PlayerState>({ action: 'open', gameId: state.gameId, year: state.year, opened: news.length }))
    } catch (e) {
      setError(err(errorCode(e)))
    }
    setAsking(false)
    setBusy(false)
  }
  const canOpen = moreNews && tickets > 0 && !closed

  return (
    <section className="ws-paper">
      <small>{t('headline')}</small>
      <h2>{state.front && tx(state.front)}</h2>
      <div className="ws-secret">
        {asking && canOpen ? (
          <div className="ws-row" role="group" aria-label={t('confirmTicket')}>
            <p><b>{t('confirmTicket')}</b><small className="ws-num">{t('ticketsLeft')} {tickets}{t('ticketUnit')}</small></p>
            <div className="ws-confirm">
              <button type="button" className="ws-btn ws-btn-small" onClick={() => setAsking(false)} disabled={busy}>{t('cancel')}</button>
              <button type="button" className="ws-btn ws-btn-main ws-btn-small" onClick={open} disabled={busy}>{t('confirmYes')}</button>
            </div>
          </div>
        ) : (
          <div className="ws-row">
            <p><b>{t('secretNews')}</b><small>{t(!moreNews ? 'allNews' : tickets === 0 ? 'noTickets' : 'openHint')}</small></p>
            {moreNews && tickets > 0 && <button type="button" className="ws-btn ws-btn-main ws-btn-small" onClick={() => setAsking(true)} disabled={closed}>{t('useTicket')}</button>}
          </div>
        )}
        {news.length > 0 && (
          <ul className="ws-news">
            {[...news].reverse().map(c => <Card key={c.tag.en} card={c} offset={offset} />)}
          </ul>
        )}
        {error && <p className="ws-error" role="alert">{error}</p>}
      </div>
    </section>
  )
}

const sameAlloc = (a: Alloc, b: Alloc) =>
  Array.from(new Set([...Object.keys(a), ...Object.keys(b)])).every(k => (a[k] ?? 0) === (b[k] ?? 0))

/** Phones keep the page size when the keyboard opens, so lift the dock above it. */
function useKeyboardHeight() {
  const [height, setHeight] = useState(0)
  useEffect(() => {
    const v = window.visualViewport
    if (!v) return
    const update = () => setHeight(v.scale > 1.01 ? 0 : Math.max(0, Math.round(window.innerHeight - v.height - v.offsetTop)))
    v.addEventListener('resize', update)
    v.addEventListener('scroll', update)
    return () => {
      v.removeEventListener('resize', update)
      v.removeEventListener('scroll', update)
    }
  }, [])
  return height
}

function Invest({ state, left, offset, accept }: InvestProps) {
  const { t, tx, err } = useLang()
  const { me, stocks } = state
  // Changes the server does not have yet. They stay on top of the shared draft, which teammates may change meanwhile.
  const [edits, setEdits] = useState<Alloc>({})
  const queue = useRef<Promise<unknown>>(Promise.resolve())
  const alloc = { ...me.draft, ...edits }
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const closed = left === 0
  const keyboard = useKeyboardHeight()
  const total = investedTotal(alloc)
  const problem = checkAlloc(alloc, stocks.filter(s => s.listed).map(s => s.id))
  const saved = me.submitted !== null && sameAlloc(alloc, me.submitted)

  /** One request at a time, so an older change can never land after a newer one. */
  const send = (body: Record<string, unknown>, sent: Alloc) => {
    const run = queue.current.then(async () => {
      accept(await post<PlayerState>({ gameId: state.gameId, year: state.year, ...body }))
      setEdits(now => Object.fromEntries(Object.entries(now).filter(([id, v]) => sent[id] !== v)))
    })
    queue.current = run.catch(() => {})
    return run
  }

  const [retry, setRetry] = useState(0)
  useEffect(() => {
    if (closed || busy || Object.keys(edits).length === 0) return
    let live = true
    const timer = setTimeout(() => {
      send({ action: 'draft', set: edits }, edits).catch(() => {
        // Offline or a busy server: the change stays on this phone and goes out again.
        setTimeout(() => { if (live) setRetry(n => n + 1) }, 1500)
      })
    }, 250)
    return () => {
      live = false
      clearTimeout(timer)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [edits, closed, busy, retry])

  const set = (id: string, value: number) => {
    setError('')
    setEdits(now => {
      const a = { ...me.draft, ...now }
      const room = 100 - (investedTotal(a) - (a[id] ?? 0))
      return { ...now, [id]: Math.max(0, Math.min(MAX_PER_STOCK, room, Math.round(value) || 0)) }
    })
  }

  const submit = async () => {
    setBusy(true)
    setError('')
    try {
      await send({ action: 'submit', alloc }, alloc)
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
          <button type="button" className="ws-link" onClick={() => setEdits(Object.fromEntries(stocks.filter(s => s.listed).map(s => [s.id, 0])))} disabled={closed}>{t('clear')}</button>
        </div>
        <ul className="ws-stocks">
          {stocks.map(s => {
            const v = alloc[s.id] ?? 0
            const price = s.prices[s.prices.length - 1]
            const last = s.returns[s.returns.length - 1]
            const name = s.name.en
            return (
              <li key={s.id} className={v > MAX_PER_STOCK ? 'is-over' : v > 0 ? 'is-on' : ''}>
                <span className="ws-stock-name">
                  <b>{tx(s.name)}</b>
                  <small className="ws-num">{v > 0 ? won((me.asset * v) / 100) : tx(s.sector)}</small>
                </span>
                {s.listed ? (
                  <>
                    <span className="ws-price ws-num">
                      {price !== null && priceText(price, s.region)}
                      {last != null && <small className={tone(last)}>{pct(last)}</small>}
                    </span>
                    <div className="ws-stepper">
                      <button type="button" aria-label={`${name} −5%`} disabled={closed || v === 0} onClick={() => set(s.id, Math.ceil(v / 5) * 5 - 5)}>−</button>
                      <label>
                        <input
                          inputMode="numeric" autoComplete="off" aria-label={`${name} %`} value={v} disabled={closed}
                          onFocus={e => e.target.select()} onChange={e => set(s.id, Number(e.target.value.replace(/\D/g, '')))}
                        />%
                      </label>
                      <button type="button" aria-label={`${name} +5%`} disabled={closed || v >= MAX_PER_STOCK || total >= 100} onClick={() => set(s.id, Math.floor(v / 5) * 5 + 5)}>+</button>
                    </div>
                  </>
                ) : <span className="ws-unlisted">{t('notListed')}</span>}
              </li>
            )
          })}
        </ul>
      </section>
      <footer className="ws-dock" style={{ bottom: keyboard }}>
        <div className="ws-gauge" aria-hidden="true">
          <i style={{ width: `${Math.min(100, total)}%` }} className={total >= MIN_INVESTED ? 'is-ok' : ''} />
          <b style={{ left: `${MIN_INVESTED}%` }} />
        </div>
        <div className="ws-row">
          <div>
            <p className="ws-num ws-dock-sum">{t('invested')} <b>{total}%</b> · {t('cash')} {100 - total}%</p>
            <p className={`ws-dock-note${error || (problem && !closed) ? ' is-bad' : ''}`} role="status">
              {error || (closed ? t('timeUpNote') : problem ? t(RULE_TEXT[problem]) : saved ? t('submittedNote') : t('ready'))}
            </p>
          </div>
          <button type="button" className={`ws-btn ws-btn-small ${saved ? 'ws-btn-done' : 'ws-btn-main'}`} disabled={busy || closed || !!problem || saved} onClick={submit}>
            {saved ? `✓ ${t('submitted')}` : closed ? t('timeUp') : t(me.submitted ? 'resubmit' : 'submit')}
          </button>
        </div>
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
        <h2>{state.start + year}{t('yearResult')}</h2>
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
                const profit = (r.before * r.alloc[s.id] * ret) / 100 / 100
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
            <span className="ws-num"><Change value={totalChange(s.prices)} /></span>
          </li>
        ))}
      </ul>
    </section>
  )
}
