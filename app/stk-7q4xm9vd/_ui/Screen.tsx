'use client'

import { useEffect } from 'react'
import { BASE_PATH, SEED_MONEY, sideName, type AdminPlayer, type AdminState } from '../_lib/rules'
import { clock, pct, priceText, signedWon, tone, totalChange, useCountdown, useGame, won } from './client'
import { useLang } from './i18n'
import { Change, LangToggle, PinForm } from './parts'
import { QR_PATH, QR_SIZE } from './qr'

// Big screen for a TV or projector. The host page picks the scene. Always bilingual.

export default function Screen() {
  const { t, err } = useLang()
  const { state, error, offset, refresh } = useGame<AdminState>('admin')
  const left = useCountdown(state?.deadline, offset)

  // Keep the laptop driving the TV awake. Browsers drop the lock when the tab is hidden, so ask again on return.
  useEffect(() => {
    const keepAwake = () => {
      if (document.visibilityState === 'visible') navigator.wakeLock?.request('screen').catch(() => {})
    }
    keepAwake()
    document.addEventListener('visibilitychange', keepAwake)
    return () => document.removeEventListener('visibilitychange', keepAwake)
  }, [])

  if (error === 'auth') return <div className="ws-landing"><LangToggle /><div className="ws-landing-body"><PinForm onDone={refresh} /></div></div>
  if (!state) return <p className="ws-loading">{error ? err(error) : t('loading')}</p>

  const { scene, year } = state.screen
  return (
    <div className="ws-screen">
      {error && <p className="ws-offline" role="status">{t('offline')}</p>}
      {scene === 'stocks' ? <Stocks key={year} state={state} year={year} />
        : scene === 'players' ? <Assets key={year} state={state} year={year} />
          : state.phase === 'lobby' ? <Join state={state} />
            : state.phase === 'invest' ? <Investing state={state} left={left} />
              : state.phase === 'final' ? <Podium state={state} />
                : <Between state={state} />}
    </div>
  )
}

function Head({ state, year, ko, en }: { state: AdminState; year: number; ko: string; en: string }) {
  return (
    <header className="ws-screen-head">
      <b className="ws-num">{state.start + year}</b>
      <h1>{ko}<small>{en}</small></h1>
      <span className="ws-num">{year + 1} / {state.rounds}</span>
    </header>
  )
}

/** Teams in order, then people who play alone. */
const byTeam = (state: AdminState) => [...state.players].sort((a, b) => (a.team || 99) - (b.team || 99) || a.name.localeCompare(b.name))

function Join({ state }: { state: AdminState }) {
  return (
    <div className="ws-join">
      <div>
        <p className="ws-num ws-join-years">{state.start} → {state.start + state.rounds - 1}</p>
        <h1>타임머신 투자왕<small>Time Machine Investor</small></h1>
        <p>QR을 찍고 이름을 입력해 입장하세요.<small>Scan the code and enter your name to join.</small></p>
        <p className="ws-url">ai4c.hanyang.ac.kr{BASE_PATH}</p>
        <ul className="ws-tags">{byTeam(state).map(p => <li key={p.id} className="is-on">{p.team > 0 && `${sideName(p, 'ko')}: `}{p.members.join(', ')}</li>)}</ul>
      </div>
      <svg viewBox={`-4 -4 ${QR_SIZE + 8} ${QR_SIZE + 8}`} role="img" aria-label="QR code" shapeRendering="crispEdges">
        <rect x="-4" y="-4" width={QR_SIZE + 8} height={QR_SIZE + 8} fill="#fff" />
        <path d={QR_PATH} fill="#15181d" />
      </svg>
    </div>
  )
}

function Investing({ state, left }: { state: AdminState; left: number | null }) {
  return (
    <>
      <Head state={state} year={state.year} ko="투자 진행 중" en="Place your investments" />
      <div className="ws-invest">
        {left !== null && <p className={`ws-num ws-count${left <= 30 ? ' is-low' : ''}`}>{clock(left)}</p>}
        <section className="ws-front">
          <small>오늘의 1면 · Front page</small>
          <h2>{state.front?.ko}</h2>
          <p>{state.front?.en}</p>
        </section>
      </div>
      <footer>
        <p>비밀 뉴스는 보기권으로 볼 수 있어요. 서로 정보를 교환하세요! <small>Use a ticket to see secret news. Trade what you know!</small></p>
        <ul className="ws-tags">
          {byTeam(state).map(p => <li key={p.id} className={p.submitted ? 'is-on' : ''}>{p.submitted ? '✓ ' : ''}{sideName(p, 'ko')}</li>)}
        </ul>
      </footer>
    </>
  )
}

function Between({ state }: { state: AdminState }) {
  const last = state.year === state.rounds - 1
  return (
    <div className="ws-between">
      <b className="ws-num">{state.start + state.year + (last ? 0 : 1)}</b>
      <h1>{last ? '최종 결과 발표만 남았습니다' : '다음 해를 준비하세요'}<small>{last ? 'Only the final results remain' : 'Get ready for the next year'}</small></h1>
    </div>
  )
}

function Stocks({ state, year }: { state: AdminState; year: number }) {
  const rows = state.stocks.filter(s => s.returns[year] != null).sort((a, b) => b.returns[year]! - a.returns[year]!)
  // One jackpot year must not flatten every other bar, so bars follow the square root of the change.
  const len = (v: number) => Math.sqrt(Math.abs(v))
  const up = Math.max(0, ...rows.map(s => (s.returns[year]! > 0 ? len(s.returns[year]!) : 0)))
  const down = Math.max(0, ...rows.map(s => (s.returns[year]! < 0 ? len(s.returns[year]!) : 0)))
  const zero = (down / (up + down || 1)) * 100
  return (
    <>
      <Head state={state} year={year} ko="종목별 주가 변동" en="Stock moves this year" />
      <ul className="ws-bars">
        {rows.map((s, i) => {
          const v = s.returns[year]!
          const w = (len(v) / (up + down || 1)) * 100
          return (
            <li key={s.id} style={{ animationDelay: `${(rows.length - 1 - i) * 0.12}s` }}>
              <span>{s.name.ko} <small>{s.name.en} · {s.prices[year + 1] != null && priceText(s.prices[year + 1]!, s.region)}{state.phase === 'final' && s.realName ? ` = ${s.realName.ko}` : ''}</small></span>
              <div><i className={v < 0 ? 'is-down' : ''} style={{ width: `${w}%`, left: `${v < 0 ? zero - w : zero}%` }} /></div>
              <b className="ws-num"><Change value={v} /></b>
            </li>
          )
        })}
      </ul>
      <footer className="ws-recap"><p>{state.recaps[year]?.ko}</p><small>{state.recaps[year]?.en}</small></footer>
    </>
  )
}

/** Assets right after `year`, and the year before. */
function assetsAt(p: AdminPlayer, year: number) {
  const i = year - p.joinYear + 1
  return i < 1 ? null : { before: p.history[i - 1], after: p.history[i] }
}

function Assets({ state, year }: { state: AdminState; year: number }) {
  const rows = state.players.map(p => ({ p, a: assetsAt(p, year) })).filter(r => r.a).map(r => ({ p: r.p, ...r.a! })).sort((x, y) => y.after - x.after)
  const max = Math.max(...rows.map(r => Math.max(r.after, r.before)), 1)
  const rankBefore = new Map([...rows].sort((x, y) => y.before - x.before).map((r, i) => [r.p.id, i]))
  return (
    <>
      <Head state={state} year={year} ko="자산 변동" en="Assets" />
      <ol className="ws-assets">
        {rows.map((r, i) => {
          const moved = year > r.p.joinYear ? rankBefore.get(r.p.id)! - i : 0
          return (
            <li key={r.p.id} style={{ animationDelay: `${(rows.length - 1 - i) * 0.25}s` }}>
              <b className="ws-num">{i > 0 && rows[i - 1].after === r.after ? '=' : i + 1}</b>
              <span>{sideName(r.p, 'ko')}<small>{moved > 0 ? `↑ ${moved}` : moved < 0 ? `↓ ${-moved}` : ''}</small></span>
              <div>
                <i style={{ width: `${(r.after / max) * 100}%` }} />
                <em style={{ left: `${(r.before / max) * 100}%` }} />
              </div>
              <strong className="ws-num">{won(r.after)}</strong>
              <span className={`ws-num ${tone(r.after - r.before)}`}>{pct((r.after / r.before - 1) * 100)}<small>{signedWon(r.after - r.before)}</small></span>
            </li>
          )
        })}
      </ol>
      <footer><small>막대의 세로선은 전년도 자산 · The line on each bar marks last year’s assets</small></footer>
    </>
  )
}

function Podium({ state }: { state: AdminState }) {
  const top = state.players.filter(p => p.rank <= 3)
  const rest = state.players.filter(p => p.rank > 3)
  return (
    <>
      <header className="ws-screen-head"><b className="ws-num">{state.start + state.rounds - 1}</b><h1>최종 결과<small>Final results</small></h1><span /></header>
      <ol className="ws-podium">
        {top.map(p => (
          <li key={p.id} data-rank={p.rank}>
            <b className="ws-num">{p.rank}</b>
            <h2>{sideName(p, 'ko')}{p.team > 0 && <small>{p.members.join(' · ')}</small>}</h2>
            <strong className="ws-num">{won(p.asset)}</strong>
            <span className={`ws-num ${tone(p.asset - SEED_MONEY)}`}>{pct((p.asset / SEED_MONEY - 1) * 100)}</span>
          </li>
        ))}
      </ol>
      <ul className="ws-tags ws-rest">{rest.map(p => <li key={p.id}>{p.rank}. {sideName(p, 'ko')} <span className="ws-num">{won(p.asset)}</span></li>)}</ul>
      <ul className="ws-reveal">
        {state.stocks.map(s => <li key={s.id}><small>{s.name.ko} {s.name.en}</small><b>{s.realName?.ko}</b><span>{s.realName?.en}</span><Change value={totalChange(s.prices)} /></li>)}
      </ul>
    </>
  )
}
