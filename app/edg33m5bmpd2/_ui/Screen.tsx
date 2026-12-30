'use client'

import { useCallback, useEffect, useState } from 'react'
import {
  ATTEMPTS, CLOSE_IN, ENVELOPES, FLOORS, MAX_PLAYERS, MAX_TRIES, MIN_PLAYERS, ROUNDS, points,
  type PublicState,
} from '../_lib/rules'
import { clock, post, stepOf, useAction, useCountdown, useRoom } from './client'
import { useT } from './i18n'
import { LETTERS, LangToggle, Meter, PastHints, Secret, WordName, nameOf } from './parts'
import { QR_PATH, QR_SIZE } from './qr'

// Big screen for a TV or projector, which can also run the game. It only ever receives PublicState, so it has no secrets to leak.

type Props = { state: PublicState }
type Send = { send: (action: string, value?: unknown) => Promise<void> }

export default function Screen() {
  const { t, err } = useT()
  const { state, error, offset, accept } = useRoom<PublicState>(true)
  const left = useCountdown(state?.deadline, offset)
  const step = state ? stepOf(state) : ''
  const send = useCallback(async (action: string, value?: unknown) => { accept(await post<PublicState>({ action, value, step }, true)) }, [accept, step])

  // Keep the laptop driving the TV awake. Browsers drop the lock when the tab is hidden, so ask again on return.
  useEffect(() => {
    const keepAwake = () => {
      if (document.visibilityState === 'visible') navigator.wakeLock?.request('screen').catch(() => {})
    }
    keepAwake()
    document.addEventListener('visibilitychange', keepAwake)
    return () => document.removeEventListener('visibilitychange', keepAwake)
  }, [])

  if (!state) return <p className="hw-loading">{error ? err(error) : t('불러오는 중…', 'Loading…')}</p>

  const { phase } = state
  const playing = phase !== 'lobby' && phase !== 'final'
  const seconds = state.paused !== null ? Math.ceil(state.paused / 1000) : left
  return (
    <div className="hw-screen">
      <header className="hw-screen-top">
        <h1><span className="hw-redacted">HIDDEN</span> WORD</h1>
        {playing && state.order.length > 0 && (
          <p>
            {t(`${state.round + 1}라운드`, `Round ${state.round + 1}`)}{state.round > 0 && ` ×${state.round + 1}`}
            {state.presenter && ` · ${t(`힌트 ${state.attempt + 1}/${ATTEMPTS}`, `Hint ${state.attempt + 1}/${ATTEMPTS}`)}`}
          </p>
        )}
        {seconds !== null && (
          <strong className={`hw-timer hw-num${seconds <= 10 ? ' is-low' : ''}`} role="timer">
            {state.paused !== null && <small>{t('일시정지', 'Paused')} </small>}{clock(seconds)}
          </strong>
        )}
      </header>
      {error && <p className="hw-offline" role="status">{err(error)}</p>}
      <main className={playing ? 'is-playing' : ''} key={step}>
        {phase === 'lobby' ? <Lobby state={state} send={send} />
          : phase === 'final' ? <Final state={state} />
            : <><div className="hw-stage"><Stage state={state} /></div><Scores state={state} /></>}
      </main>
      <Controls key={`controls-${step}`} state={state} send={send} />
    </div>
  )
}

function Controls({ state, send }: Props & Send) {
  const { t } = useT()
  const { run, busy, error } = useAction(send)
  const [asking, setAsking] = useState(false)
  const { phase } = state
  const playing = phase !== 'lobby' && phase !== 'final'
  const fullscreen = () => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.())?.catch(() => {})
  return (
    <footer className="hw-controls">
      {asking ? (
        <>
          <p>{t('이번 게임을 버리고 대기실로 갈까요? 참가자는 그대로 남아요.', 'Drop this game and go back to the lobby? The players stay.')}</p>
          <button type="button" className="hw-btn" disabled={busy} onClick={() => run('again')}>{t('대기실로 가기', 'Go to lobby')}</button>
          <button type="button" className="hw-btn" onClick={() => setAsking(false)}>{t('계속하기', 'Keep playing')}</button>
        </>
      ) : (
        <>
          {playing && (state.paused !== null
            ? <button type="button" className="hw-btn hw-btn-main" disabled={busy} onClick={() => run('resume')}>{t('다시 시작', 'Resume')}</button>
            : <button type="button" className="hw-btn" disabled={busy} onClick={() => run('pause')}>{t('일시정지', 'Pause')}</button>)}
          {playing && phase !== 'result' && state.paused === null && (
            <button type="button" className="hw-btn" disabled={busy} onClick={() => run('close')}>{t(`${CLOSE_IN}초 뒤 마감`, `Close in ${CLOSE_IN}s`)}</button>
          )}
          {phase === 'result' && <button type="button" className="hw-btn hw-btn-main" disabled={busy} onClick={() => run('next')}>{state.answer ? t('다음으로', 'Continue') : t('다음 힌트로', 'Next hint')}</button>}
          {phase === 'final' && <button type="button" className="hw-btn hw-btn-main" disabled={busy} onClick={() => run('again')}>{t('한 번 더 하기', 'Play again')}</button>}
          {error && <p role="alert">{error}</p>}
          <span className="hw-controls-end">
            {playing && <button type="button" className="hw-link" onClick={() => setAsking(true)}>{t('게임 중단', 'Stop game')}</button>}
            <button type="button" className="hw-link" onClick={fullscreen}>{t('전체 화면', 'Full screen')}</button>
            <LangToggle />
          </span>
        </>
      )}
    </footer>
  )
}

function Lobby({ state, send }: Props & Send) {
  const { t } = useT()
  const { run, busy, error } = useAction(send)
  const few = state.players.length < MIN_PLAYERS
  return (
    <div className="hw-screen-lobby">
      <section className="hw-card hw-center">
        <svg viewBox={`-3 -3 ${QR_SIZE + 6} ${QR_SIZE + 6}`} role="img" aria-label="QR code" shapeRendering="crispEdges"><path d={QR_PATH} fill="#111716" /></svg>
        <h2>{t('QR을 찍고 이름을 입력하세요', 'Scan and enter your name')}</h2>
        <p className="hw-dim">ai4c.hanyang.ac.kr/edg33m5bmpd2</p>
      </section>
      <section className="hw-card">
        <h2>{t('참가자', 'Players')} <span className="hw-dim hw-num">{state.players.length}/{MAX_PLAYERS}</span></h2>
        <ul className="hw-list">
          {state.players.map(p => (
            <li key={p.id}><b>{p.name}</b><button type="button" className="hw-link" disabled={busy} onClick={() => run('kick', p.id)}>{t('내보내기', 'Remove')}</button></li>
          ))}
          {!state.players.length && <li className="hw-dim">{t('아직 아무도 없어요', 'Nobody yet')}</li>}
        </ul>
        <label className="hw-setting">
          <span>{t('힌트 최저 유사도', 'Lowest similarity for a hint')}<small>{t('못 넘기면 게임이 아주 가까운 단어를 공개해요', 'If missed, the game reveals a very close word')}</small></span>
          <select value={state.floor} disabled={busy} onChange={e => run('floor', Number(e.target.value))}>
            {FLOORS.map(f => <option key={f} value={f}>{f ? `${f}%` : t('제한 없음', 'No limit')}</option>)}
          </select>
        </label>
        {error && <p className="hw-error" role="alert">{error}</p>}
        <button type="button" className="hw-btn hw-btn-main" disabled={busy || few} onClick={() => run('start')}>
          {few ? t('2명부터 시작할 수 있어요', 'Needs 2 players') : t('게임 시작', 'Start game')}
        </button>
      </section>
    </div>
  )
}

function Stage({ state }: Props) {
  const { t } = useT()
  const presenter = nameOf(state, state.presenter)
  const worth = points(state.round, state.attempt)
  if (state.phase === 'envelope') {
    return (
      <section className="hw-card">
        <h2>{t('휴대폰에서 봉투를 하나씩 고르세요', 'Pick an envelope on your phone')}</h2>
        <div className="hw-envelopes">
          {Array.from({ length: ENVELOPES }, (_, i) => (
            <div key={i} className={`hw-envelope hw-env-${i}`}><b>{LETTERS[i]}</b><small>{state.players.find(p => p.envelope === i)?.name}</small></div>
          ))}
        </div>
      </section>
    )
  }
  if (state.phase === 'word') {
    return (
      <section className="hw-card hw-center">
        <h2>{t('숨길 단어를 고르는 중', 'Choosing hidden words')}</h2>
        <Secret word={null} open={false} />
        <p className="hw-num">{t(`${state.players.length}명 중 ${state.players.filter(p => p.ready).length}명 완료`, `${state.players.filter(p => p.ready).length} of ${state.players.length} ready`)}</p>
      </section>
    )
  }
  if (state.phase === 'hint') {
    return (
      <>
        <section className="hw-card hw-center">
          <h2>{t(`${presenter} 님이 힌트를 찾는 중`, `${presenter} is looking for a hint`)}</h2>
          <Secret word={null} open={false} />
          <p className="hw-num">{t(`단어 ${state.tried}/${MAX_TRIES}개 입력 · 이번 정답은 ${worth}점`, `${state.tried}/${MAX_TRIES} words tried · worth ${worth}`)}</p>
        </section>
        <PastHints attempts={state.attempts} state={state} />
      </>
    )
  }
  if (state.phase === 'guess') {
    const hint = state.hint!
    return (
      <>
        <section className="hw-card">
          <h2>{t(`${presenter} 님의 힌트`, `Hint from ${presenter}`)}{hint.auto && ` · ${t('게임이 대신 공개', 'given by the game')}`}</h2>
          <p className="hw-hint" lang="en">{hint.word}</p>
          <Meter percent={hint.percent} />
          <p className="hw-num">{t('유사도', 'Similarity')} {hint.percent.toFixed(1)}% · {t(`정답은 ${worth}점`, `worth ${worth}`)}</p>
        </section>
        <PastHints attempts={state.attempts} state={state} />
      </>
    )
  }
  const last = state.attempts[state.attempts.length - 1]
  return (
    <section className="hw-card">
      <h2>{last.answers.some(a => a.correct) ? t('정답자가 나왔어요!', 'Found it!') : t(`아무도 못 맞혔어요. ${presenter} 님 +${worth}점`, `Nobody got it. ${presenter} +${worth}`)}</h2>
      <Secret word={state.answer} open={!!state.answer} />
      <p className="hw-dim">{t('힌트', 'Hint')}: <b lang="en">{last.hint.word}</b> {last.hint.percent.toFixed(1)}%</p>
      <ul className="hw-list">
        {last.answers.map(a => (
          <li key={a.id} className={a.correct ? 'is-right' : ''}>
            <span>{nameOf(state, a.id)}</span>
            <span><b lang="en">{a.word ?? t('답 없음', 'No guess')}</b> <em>{a.correct ? `+${worth}` : t('오답', 'Wrong')}</em></span>
          </li>
        ))}
      </ul>
    </section>
  )
}

function Scores({ state }: Props) {
  const { t } = useT()
  const players = state.order.length ? state.order.map(id => state.players.find(p => p.id === id)!) : state.players
  return (
    <section className="hw-scores" aria-label={t('점수', 'Scores')}>
      <ol>
        {players.map(p => (
          <li key={p.id} className={p.id === state.presenter ? 'is-presenter' : ''}>
            {p.envelope !== null && <i className={`hw-env-${p.envelope}`} aria-hidden="true" />}
            <span>{p.name}</span>
            <small>{p.id === state.presenter ? t('출제자', 'Presenter') : p.ready ? t('완료', 'Ready') : ''}</small>
            <b className="hw-num">{p.score}</b>
          </li>
        ))}
      </ol>
      {state.order.length > 0 && <p className="hw-dim">{t('위에서부터 출제 순서예요.', 'Listed in presenting order.')}</p>}
    </section>
  )
}

function Final({ state }: Props) {
  const { t } = useT()
  const ranked = [...state.players].sort((a, b) => b.score - a.score)
  return (
    <div className="hw-screen-final">
      <section className="hw-card">
        <h2>{t('우승', 'Winner')}</h2>
        <p className="hw-winner">{ranked.filter(p => p.score === ranked[0].score).map(p => p.name).join(', ')}</p>
        <ol className="hw-list">
          {ranked.map(p => <li key={p.id}><span><b className="hw-num">{1 + ranked.filter(x => x.score > p.score).length}</b> {p.name}</span><b className="hw-num">{t(`${p.score}점`, `${p.score}`)}</b></li>)}
        </ol>
      </section>
      {Array.from({ length: ROUNDS }, (_, r) => (
        <section key={r} className="hw-card">
          <h2>{t(`${r + 1}라운드 히든 워드`, `Hidden words of round ${r + 1}`)}</h2>
          <ul className="hw-list">
            {state.history.filter(h => h.round === r).map(h => <li key={h.presenter}><span>{nameOf(state, h.presenter)}</span><span><WordName word={h.word} /></span></li>)}
          </ul>
        </section>
      ))}
    </div>
  )
}
