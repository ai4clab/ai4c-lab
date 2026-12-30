'use client'

import { useState, type FormEvent } from 'react'
import { ATTEMPTS, DEFAULT_FLOOR, MAX_TRIES, STOP_AT, WORD_MAX, type Attempt, type PublicState } from '../_lib/rules'
import type { Word } from '../_lib/words'
import { errorCode } from './client'
import { useT } from './i18n'

export function LangToggle() {
  const { lang, setLang } = useT()
  return (
    <div className="hw-lang" role="group" aria-label="Language">
      <button type="button" aria-pressed={lang === 'ko'} onClick={() => setLang('ko')}>한국어</button>
      <button type="button" aria-pressed={lang === 'en'} onClick={() => setLang('en')}>English</button>
    </div>
  )
}

/** Similarity from 0 to 100, with a mark where a hint ends the search. */
export function Meter({ percent }: { percent: number }) {
  return (
    <span className={`hw-meter${percent >= STOP_AT ? ' is-hot' : ''}`} aria-hidden="true">
      <i style={{ width: `${percent}%` }} /><b style={{ left: `${STOP_AT}%` }} />
    </span>
  )
}

/** One English word and a button. Keeps the text if the word is refused, so a typo is quick to fix. */
export function WordForm({ label, button, onSend, onType, disabled }: {
  label: string; button: string; disabled?: boolean
  onSend: (word: string) => Promise<unknown>; onType?: (word: string) => void
}) {
  const { t, err } = useT()
  const [word, setWord] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const change = (w: string) => {
    setWord(w)
    setError('')
    onType?.(w)
  }
  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (busy || !word.trim()) return
    setBusy(true)
    try {
      await onSend(word)
      change('')
    } catch (x) {
      setError(err(errorCode(x)))
    }
    setBusy(false)
  }
  return (
    <form className="hw-word-form" onSubmit={submit}>
      <label>
        <span>{label}</span>
        <input
          value={word} onChange={e => change(e.target.value)} disabled={disabled} maxLength={WORD_MAX} placeholder={t('영어 단어', 'English word')}
          autoComplete="off" autoCapitalize="none" autoCorrect="off" spellCheck={false} lang="en" enterKeyHint="send"
        />
      </label>
      <button className="hw-btn hw-btn-main" disabled={disabled || busy || !word.trim()}>{button}</button>
      {error && <p className="hw-error" role="alert">{error}</p>}
    </form>
  )
}

export function Rules() {
  const { t } = useT()
  return (
    <ol className="hw-rules">
      <li>{t('색 봉투를 하나 골라 단어 5개를 받고, 라운드마다 하나를 히든 워드로 정합니다.', 'Pick an envelope with 5 words. Each round, choose one as your hidden word.')}</li>
      <li>{t('한 명씩 돌아가며 출제자가 됩니다. 순서는 라운드마다 추첨합니다.', 'Everyone presents once per round, in a random order.')}</li>
      <li>{t(
        `출제자는 2분 동안 관련 단어를 최대 ${MAX_TRIES}개 입력합니다. 유사도 ${STOP_AT}% 이상이 나오면 바로 그 단어가, 아니면 가장 높았던 단어가 힌트로 공개됩니다.`,
        `The presenter has 2 minutes and up to ${MAX_TRIES} tries. The first word at ${STOP_AT}% or more becomes the hint at once. Otherwise the highest one does.`)}</li>
      <li>{t(`힌트로는 Tesla, Seoul 같은 이름도 쓸 수 있습니다. 정답이 들어간 단어는 안 됩니다. 가장 높은 단어가 최저 유사도(기본 ${DEFAULT_FLOOR}%)에 못 미치거나 입력이 없으면 게임이 아주 가까운 단어를 대신 공개합니다.`, `Names like Tesla or Seoul are fine as hints. Words containing the answer are not. If your best word is below the lowest similarity (normally ${DEFAULT_FLOOR}%), or there is none, the game reveals a very close word instead.`)}</li>
      <li>{t('나머지는 30초 안에 히든 워드를 맞힙니다. 맞힌 사람은 모두 점수를 받습니다.', 'The others have 30 seconds to guess. Everyone who is right scores.')}</li>
      <li>{t(`아무도 못 맞히면 출제자가 점수를 받고 다음 힌트를 냅니다. (최대 ${ATTEMPTS}번, 1·2·3점)`, `If nobody is right, the presenter scores and gives another hint (up to ${ATTEMPTS}, worth 1, 2 and 3 points).`)}</li>
      <li>{t('2라운드는 점수가 2배입니다.', 'Points are doubled in round 2.')}</li>
    </ol>
  )
}

export const nameOf = (state: PublicState, id: string | null) => state.players.find(p => p.id === id)?.name ?? '?'

export const LETTERS = 'ABCDEFGH'

export function WordName({ word }: { word: Word }) {
  return <><b lang="en">{word.en}</b> <small lang="ko">{word.ko}</small></>
}

/** The hidden word: a black bar, which opens at the end of the turn. */
export function Secret({ word, open }: { word: Word | null; open: boolean }) {
  const { t } = useT()
  return (
    <p className={`hw-secret${open ? ' is-open' : ''}`}>
      {word ? <WordName word={word} /> : <span aria-label={t('숨겨진 단어', 'Hidden word')} />}
    </p>
  )
}

export function PastHints({ attempts, state }: { attempts: Attempt[]; state: PublicState }) {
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
