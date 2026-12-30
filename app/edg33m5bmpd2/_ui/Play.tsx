'use client'

import { useRouter } from 'next/navigation'
import { useCallback, useEffect, useRef, useState } from 'react'
import {
  ATTEMPTS, BASE_PATH, ENVELOPES, FLOORS, MAX_PLAYERS, MAX_TRIES, MIN_PLAYERS, ROUNDS, STOP_AT, points,
  type Attempt, type State, type Turn,
} from '../_lib/rules'
import type { Word } from '../_lib/words'
import { clock, errorCode, post, stepOf, useCountdown, useRoom } from './client'
import { useT } from './i18n'
import { LangToggle, Meter, Rules, WordForm } from './parts'

type Send = (action: string, value?: unknown) => Promise<void>
type Props = { state: State; send: Send; left: number | null }

export default function Play() {
  const { t, err } = useT()
  const router = useRouter()
  const { state, error, offset, accept } = useRoom()
  const left = useCountdown(state?.deadline, offset)

  useEffect(() => {
    if (error === 'auth') router.replace(BASE_PATH)
  }, [error, router])

  const step = state ? stepOf(state) : ''
  useEffect(() => { window.scrollTo({ top: 0, behavior: 'instant' }) }, [step])

  const send = useCallback<Send>(async (action, value) => { accept(await post<State>({ action, value, step })) }, [accept, step])

  if (!state) return <p className="hw-loading">{error && error !== 'auth' ? err(error) : t('불러오는 중…', 'Loading…')}</p>

  const props = { state, send, left }
  const inTurn = state.phase === 'hint' || state.phase === 'guess' || state.phase === 'result'
  return (
    <div className="hw-play">
      <header className="hw-top">
        <p>
          <b>{state.code}</b>
          {state.order.length > 0 && state.phase !== 'final' && <span>{t(`${state.round + 1}라운드`, `Round ${state.round + 1}`)}{state.round > 0 && ` ×${state.round + 1}`}</span>}
          {inTurn && <span>{t(`${state.attempt + 1}차`, `Hint ${state.attempt + 1}`)}/{ATTEMPTS}</span>}
        </p>
        {left !== null && <strong className={`hw-timer hw-num${left <= 10 ? ' is-low' : ''}`} role="timer">{clock(left)}</strong>}
      </header>
      {error && <p className="hw-offline" role="status">{err(error)}</p>}
      <div className="hw-body" key={step}>
        {state.phase === 'lobby' && <Lobby {...props} />}
        {state.phase === 'envelope' && <Envelopes {...props} />}
        {state.phase === 'word' && <ChooseWord {...props} />}
        {state.phase === 'hint' && <HintPhase {...props} />}
        {state.phase === 'guess' && <GuessPhase {...props} />}
        {state.phase === 'result' && <Result {...props} />}
        {state.phase === 'final' && <Final {...props} />}
        {state.phase !== 'lobby' && state.phase !== 'final' && <Scores state={state} />}
      </div>
    </div>
  )
}

const nameOf = (state: State, id: string | null) => state.players.find(p => p.id === id)?.name ?? '?'

/** A button that sends an action and shows why it was refused. */
function useAction(send: Send) {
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
  return { busy, run, message: error && <p className="hw-error" role="alert">{error}</p> }
}

function Lobby({ state, send }: Props) {
  const { t } = useT()
  const router = useRouter()
  const { busy, run, message } = useAction(send)
  const [copied, setCopied] = useState(false)
  const host = state.players.find(p => p.id === state.me.id)?.host
  const share = async () => {
    const url = `${window.location.origin}${BASE_PATH}?room=${state.code}`
    try {
      if (navigator.share) await navigator.share({ title: 'Hidden Word', url })
      else {
        await navigator.clipboard.writeText(url)
        setCopied(true)
      }
    } catch { /* closed the share sheet */ }
  }
  const leave = async () => {
    // The answer to leaving is always "not in a room", which is what we want.
    await send('leave').catch(() => {})
    router.replace(BASE_PATH)
  }
  return (
    <>
      <section className="hw-card hw-center">
        <p className="hw-dim">{t('방 코드', 'Room code')}</p>
        <p className="hw-code">{state.code}</p>
        <button type="button" className="hw-btn" onClick={share}>{copied ? t('링크를 복사했어요', 'Link copied') : t('초대 링크 보내기', 'Share invite link')}</button>
      </section>
      <section className="hw-card">
        <h2>{t('참가자', 'Players')} <span className="hw-dim hw-num">{state.players.length}/{MAX_PLAYERS}</span></h2>
        <ul className="hw-list">
          {state.players.map(p => (
            <li key={p.id}>
              <span>{p.name}{p.id === state.me.id && ` (${t('나', 'me')})`}</span>
              {p.host ? <small>{t('방장', 'Host')}</small>
                : host && <button type="button" className="hw-link" disabled={busy} onClick={() => run('kick', p.id)}>{t('내보내기', 'Remove')}</button>}
            </li>
          ))}
        </ul>
        {host ? (
          <label className="hw-setting">
            <span>{t('힌트 최저 유사도', 'Lowest similarity for a hint')}<small>{t('못 넘기면 게임이 아주 가까운 단어를 공개해요', 'If missed, the game reveals a very close word')}</small></span>
            <select value={state.floor} disabled={busy} onChange={e => run('floor', Number(e.target.value))}>
              {FLOORS.map(f => <option key={f} value={f}>{f ? `${f}%` : t('제한 없음', 'No limit')}</option>)}
            </select>
          </label>
        ) : state.floor > 0 && <p className="hw-dim">{t(`힌트 최저 유사도: ${state.floor}%`, `Lowest similarity for a hint: ${state.floor}%`)}</p>}
        {message}
        {host
          ? <button type="button" className="hw-btn hw-btn-main" disabled={busy || state.players.length < MIN_PLAYERS} onClick={() => run('start')}>
              {state.players.length < MIN_PLAYERS ? t('2명부터 시작할 수 있어요', 'Waiting for a second player') : t('게임 시작', 'Start game')}
            </button>
          : <p className="hw-center hw-dim">{t('방장이 시작하기를 기다리는 중', 'Waiting for the host to start')}</p>}
      </section>
      <section className="hw-card"><h2>{t('게임 방법', 'How to play')}</h2><Rules /></section>
      <div className="hw-foot"><LangToggle /><button type="button" className="hw-link" onClick={leave}>{t('방 나가기', 'Leave room')}</button></div>
    </>
  )
}

const LETTERS = 'ABCDEFGH'

function Envelopes({ state, send }: Props) {
  const { t } = useT()
  const { busy, run, message } = useAction(send)
  const mine = state.players.find(p => p.id === state.me.id)!.envelope
  return (
    <section className="hw-card">
      <h2>{mine === null ? t('봉투를 하나 고르세요', 'Pick an envelope') : t('다른 사람이 고르는 중이에요', 'Waiting for the others')}</h2>
      <p className="hw-dim">{t('서로 다른 분야의 단어 5개가 들어 있어요.', 'Each holds 5 words from different topics.')}</p>
      <div className="hw-envelopes">
        {Array.from({ length: ENVELOPES }, (_, i) => {
          const owner = state.players.find(p => p.envelope === i)
          return (
            <button key={i} type="button" className={`hw-envelope hw-env-${i}`} disabled={busy || mine !== null || !!owner} onClick={() => run('envelope', i)}>
              <b>{LETTERS[i]}</b><small>{owner?.name}</small>
            </button>
          )
        })}
      </div>
      {message}
    </section>
  )
}

function WordName({ word }: { word: Word }) {
  return <><b lang="en">{word.en}</b> <small lang="ko">{word.ko}</small></>
}

function ChooseWord({ state, send }: Props) {
  const { t } = useT()
  const { busy, run, message } = useAction(send)
  const { words, picks, used } = state.me
  const pick = picks[state.round]
  return (
    <section className="hw-card">
      <h2>{t(`${state.round + 1}라운드에 숨길 단어를 고르세요`, `Choose your hidden word for round ${state.round + 1}`)}</h2>
      <p className="hw-dim">{state.round > 0 ? t('이번 라운드는 점수가 2배예요. 이미 쓴 단어는 고를 수 없어요.', 'Points are doubled. You cannot use the same word again.') : t('화면을 다른 사람에게 보여 주지 마세요!', 'Keep your screen to yourself!')}</p>
      <div className="hw-choices">
        {words.map(w => (
          <button key={w.en} type="button" aria-pressed={w.en === pick} disabled={busy || used.includes(w.en)} onClick={() => run('word', w.en)}><WordName word={w} /></button>
        ))}
      </div>
      {message}
      {pick && <p className="hw-dim" role="status">{t('정했어요. 모두 고를 때까지 바꿀 수 있어요.', 'Chosen. You can change it until everyone is ready.')}</p>}
    </section>
  )
}

/** The hidden word: a black bar, which opens at the end of the turn. */
function Secret({ word, open }: { word: Word | null; open: boolean }) {
  const { t } = useT()
  return (
    <p className={`hw-secret${open ? ' is-open' : ''}`}>
      {word ? <WordName word={word} /> : <span aria-label={t('숨겨진 단어', 'Hidden word')} />}
    </p>
  )
}

function PastHints({ attempts, state }: { attempts: Attempt[]; state: State }) {
  const { t } = useT()
  if (!attempts.length) return null
  return (
    <section className="hw-card">
      <h2>{t('지난 힌트', 'Earlier hints')}</h2>
      <ul className="hw-past">
        {attempts.map(a => (
          <li key={a.hint.word}>
            <p><b lang="en">{a.hint.word}</b> <span className="hw-num">{a.hint.percent.toFixed(1)}%</span></p>
            <small>{t('오답', 'Wrong')}: {a.answers.map(x => `${nameOf(state, x.id)} ${x.word ?? '–'}`).join(', ')}</small>
          </li>
        ))}
      </ul>
    </section>
  )
}

function HintPhase({ state, send, left }: Props) {
  const { t } = useT()
  const { secret, tries } = state.me
  const best = Math.max(0, ...tries.map(x => x.percent))
  if (!secret) {
    return (
      <>
        <section className="hw-card hw-center">
          <h2>{t(`${nameOf(state, state.presenter)} 님이 힌트를 찾는 중`, `${nameOf(state, state.presenter)} is looking for a hint`)}</h2>
          <Secret word={null} open={false} />
          <p className="hw-dim">{t(`이번 정답은 ${points(state.round, state.attempt)}점`, `Worth ${points(state.round, state.attempt)} point(s)`)}</p>
        </section>
        <PastHints attempts={state.attempts} state={state} />
      </>
    )
  }
  return (
    <>
      <section className="hw-card">
        <p className="hw-dim">{t('내 히든 워드', 'My hidden word')}</p>
        <Secret word={secret} open />
        <WordForm
          label={t(`힌트 후보 (${tries.length}/${MAX_TRIES})`, `Hint idea (${tries.length}/${MAX_TRIES})`)}
          button={t('입력', 'Enter')} disabled={left === 0} onSend={w => send('try', w)}
        />
        <p className="hw-dim">{t(
          `${STOP_AT}%를 넘기면 바로 공개, ${MAX_TRIES}개를 다 쓰거나 시간이 끝나면 가장 높은 단어가 공개돼요.`,
          `${STOP_AT}% or more is revealed at once. After ${MAX_TRIES} tries or when time is up, the highest one is.`)}
          {state.floor > 0 && ` ${t(`${state.floor}% 이상이어야 해요.`, `It must reach ${state.floor}%.`)}`}
        </p>
        <ul className="hw-tries" aria-live="polite">
          {[...tries].reverse().map(x => (
            <li key={x.word} className={x.percent === best ? 'is-best' : ''}>
              <b lang="en">{x.word}</b><span className="hw-num">{x.percent.toFixed(1)}%</span><Meter percent={x.percent} />
              {x.percent === best && <small>{t('지금 끝나면 이 단어가 공개돼요', 'This one would be revealed')}</small>}
            </li>
          ))}
        </ul>
      </section>
      <PastHints attempts={state.attempts} state={state} />
    </>
  )
}

function GuessPhase({ state, send, left }: Props) {
  const { t } = useT()
  const { me, hint } = state
  const draft = useRef('')
  // When time runs out, a word that is typed but not confirmed still counts.
  const late = left === 0 && !me.guess && !me.secret
  useEffect(() => {
    if (late && draft.current.trim()) send('guess', draft.current).catch(() => {})
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [late])
  const waiting = state.players.filter(p => p.id !== state.presenter && !p.ready).map(p => p.name)
  return (
    <>
      <section className="hw-card">
        <p className="hw-dim">{t(`${nameOf(state, state.presenter)} 님의 힌트`, `Hint from ${nameOf(state, state.presenter)}`)}{hint!.auto && ` · ${t('게임이 대신 공개', 'given by the game')}`}</p>
        <p className="hw-hint" lang="en">{hint!.word}</p>
        <p className="hw-hint-percent hw-num">{t('유사도', 'Similarity')} {hint!.percent.toFixed(1)}%</p>
        <Meter percent={hint!.percent} />
        {me.secret && <p>{t('내 히든 워드', 'My hidden word')}: <WordName word={me.secret} /></p>}
        {!me.secret && !me.guess && (
          <WordForm label={t('히든 워드는?', 'What is the hidden word?')} button={t('확정', 'Confirm')} disabled={left === 0} onType={w => { draft.current = w }} onSend={w => send('guess', w)} />
        )}
        {me.guess && <p className="hw-locked">{t('내 답', 'My guess')}: <b lang="en">{me.guess}</b></p>}
        {waiting.length > 0 && (me.guess || me.secret) && <p className="hw-dim">{t('기다리는 중', 'Waiting for')}: {waiting.join(', ')}</p>}
      </section>
      <PastHints attempts={state.attempts} state={state} />
    </>
  )
}

function Result({ state, send }: Props) {
  const { t } = useT()
  const { busy, run, message } = useAction(send)
  const last = state.attempts[state.attempts.length - 1]
  const worth = points(state.round, state.attempt)
  const found = last.answers.some(a => a.correct)
  const presenter = nameOf(state, state.presenter)
  return (
    <section className="hw-card">
      <h2>{found ? t('정답자가 나왔어요!', 'Found it!') : t(`아무도 못 맞혔어요. ${presenter} 님 +${worth}점`, `Nobody got it. ${presenter} +${worth}`)}</h2>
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
      {message}
      {state.players.find(p => p.id === state.me.id)?.host && (
        <button type="button" className="hw-btn" disabled={busy} onClick={() => run('next')}>{state.answer ? t('다음으로', 'Continue') : t('다음 힌트로', 'Next hint')}</button>
      )}
    </section>
  )
}

function Scores({ state }: { state: State }) {
  const { t } = useT()
  const players = state.order.length ? state.order.map(id => state.players.find(p => p.id === id)!) : state.players
  return (
    <section className="hw-scores" aria-label={t('점수', 'Scores')}>
      <ol>
        {players.map(p => (
          <li key={p.id} className={p.id === state.presenter ? 'is-presenter' : ''}>
            {p.envelope !== null && <i className={`hw-env-${p.envelope}`} aria-hidden="true" />}
            <span>{p.name}{p.id === state.me.id && ` (${t('나', 'me')})`}</span>
            <small>{p.id === state.presenter ? t('출제자', 'Presenter') : p.ready ? t('완료', 'Ready') : ''}</small>
            <b className="hw-num">{p.score}</b>
          </li>
        ))}
      </ol>
      {state.order.length > 0 && <p className="hw-dim">{t('위에서부터 출제 순서예요.', 'Listed in presenting order.')}</p>}
    </section>
  )
}

function Final({ state, send }: Props) {
  const { t } = useT()
  const { busy, run, message } = useAction(send)
  const ranked = [...state.players].sort((a, b) => b.score - a.score)
  const rank = (score: number) => 1 + ranked.filter(p => p.score > score).length
  const winners = ranked.filter(p => p.score === ranked[0].score).map(p => p.name)
  const describe = (turn: Turn) => {
    const last = turn.attempts[turn.attempts.length - 1]
    const right = last.answers.filter(a => a.correct).map(a => nameOf(state, a.id))
    return right.length ? t(`${turn.attempts.length}차에 ${right.join(', ')} 정답`, `${right.join(', ')} got it on hint ${turn.attempts.length}`) : t('끝까지 숨겼어요', 'Never found')
  }
  return (
    <>
      <section className="hw-card">
        <p className="hw-dim">{t('우승', 'Winner')}</p>
        <p className="hw-winner">{winners.join(', ')}</p>
        <ol className="hw-list">
          {ranked.map(p => (
            <li key={p.id}><span><b className="hw-num">{rank(p.score)}</b> {p.name}{p.id === state.me.id && ` (${t('나', 'me')})`}</span><b className="hw-num">{t(`${p.score}점`, `${p.score}`)}</b></li>
          ))}
        </ol>
        {message}
        {state.players.find(p => p.id === state.me.id)?.host
          ? <button type="button" className="hw-btn hw-btn-main" disabled={busy} onClick={() => run('again')}>{t('같은 방에서 한 번 더', 'Play again in this room')}</button>
          : <p className="hw-dim hw-center">{t('방장이 한 번 더 시작할 수 있어요', 'The host can start another game')}</p>}
      </section>
      {Array.from({ length: ROUNDS }, (_, r) => (
        <section key={r} className="hw-card">
          <h2>{t(`${r + 1}라운드 히든 워드`, `Hidden words of round ${r + 1}`)}</h2>
          <ul className="hw-past">
            {state.history.filter(h => h.round === r).map(h => (
              <li key={h.presenter}>
                <p>{nameOf(state, h.presenter)}: <WordName word={h.word} /></p>
                <small>{h.attempts.map(a => `${a.hint.word} ${a.hint.percent.toFixed(1)}%`).join(' → ')} · {describe(h)}</small>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </>
  )
}
