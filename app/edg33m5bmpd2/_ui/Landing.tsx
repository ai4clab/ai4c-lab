'use client'

import { useRouter } from 'next/navigation'
import { useState, type FormEvent } from 'react'
import { BASE_PATH, NAME_MAX, type PracticeResult } from '../_lib/rules'
import { PRACTICE, type Practice } from '../_lib/practice'
import { errorCode, post } from './client'
import { useT } from './i18n'
import { LangToggle, Meter, Rules, WordForm } from './parts'

export default function Landing({ joining }: { joining: boolean }) {
  const { t, err } = useT()
  const router = useRouter()
  const [player, setPlayer] = useState(joining)
  const [name, setName] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setBusy(true)
    setError('')
    try {
      await post({ action: 'join', name })
      router.push(`${BASE_PATH}/play`)
    } catch (x) {
      setError(err(errorCode(x)))
      setBusy(false)
    }
  }

  return (
    <div className="hw-landing">
      <div className="hw-landing-top"><LangToggle /></div>
      <header>
        <h1><span className="hw-redacted">HIDDEN</span> WORD</h1>
        <p>{t('내 단어는 숨기고, 남의 단어는 맞히세요. 2~6명, 영어 단어로 합니다.', 'Hide your word and find theirs. 2 to 6 players, in easy English.')}</p>
      </header>
      {player ? (
        <form className="hw-card hw-enter" onSubmit={submit}>
          <label>
            <span>{t('이름', 'Your name')}</span>
            <input value={name} onChange={e => setName(e.target.value)} maxLength={NAME_MAX} autoComplete="off" autoFocus />
          </label>
          {error && <p className="hw-error" role="alert">{error}</p>}
          <button className="hw-btn hw-btn-main" disabled={busy || !name.trim()}>{t('입장하기', 'Join')}</button>
          <button type="button" className="hw-link" onClick={() => setPlayer(false)}>{t('뒤로', 'Back')}</button>
        </form>
      ) : (
        <div className="hw-roles">
          <button type="button" className="is-player" onClick={() => setPlayer(true)}>
            <b>{t('참가자', 'Player')}</b><small>{t('내 휴대폰으로 게임하기', 'Play on this phone')}</small>
          </button>
          <button type="button" onClick={() => router.push(`${BASE_PATH}/screen`)}>
            <b>{t('중계 스크린', 'Big screen')}</b><small>{t('TV나 빔에 띄우고 진행하기', 'Show and run the game on a TV')}</small>
          </button>
        </div>
      )}
      <PracticeCard />
      <section className="hw-card">
        <h2>{t('게임 방법', 'How to play')}</h2>
        <Rules />
      </section>
      <p className="hw-credit">
        {t('유사도 데이터', 'Similarity data')}: <a href="https://github.com/commonsense/conceptnet-numberbatch" target="_blank" rel="noopener noreferrer">ConceptNet Numberbatch</a> (CC BY-SA 4.0)
      </p>
    </div>
  )
}

function PracticeCard() {
  const { t } = useT()
  const [target, setTarget] = useState<Practice>('sea')
  const [results, setResults] = useState<PracticeResult[]>([])
  const shown = results.filter(r => r.target === target)
  const comment = (r: PracticeResult) =>
    r.same ? t('정답이에요!', 'That is the answer!')
      : r.percent >= 95 ? t('거의 같은 뜻이거나 늘 붙어 다니는 단어', 'Nearly the same, or always together')
        : r.percent >= 80 ? t('같은 장면에 자주 나오는 단어', 'Often in the same scene')
          : r.percent >= 45 ? t('이어지긴 하지만 먼 단어', 'Related, but far away')
            : t('거의 관계없는 단어', 'Hardly related')
  return (
    <section className="hw-card">
      <h2>{t('유사도 연습', 'Try the similarity')}</h2>
      <p className="hw-dim">{t('정답을 하나 고르고, 떠오르는 단어가 얼마나 가까운지 확인하세요.', 'Pick an answer, then see how close your words are.')}</p>
      <div className="hw-chips" role="group" aria-label={t('정답', 'Answer')}>
        {PRACTICE.map(p => <button key={p} type="button" lang="en" aria-pressed={p === target} onClick={() => setTarget(p)}>{p}</button>)}
      </div>
      <WordForm
        label={t('비교할 단어', 'Your word')} button={t('확인', 'Check')}
        onSend={async word => {
          const r = await post<PracticeResult>({ action: 'practice', target, word })
          setResults(list => [r, ...list.filter(x => x.word !== r.word || x.target !== r.target)].slice(0, 12))
        }}
      />
      <ul className="hw-tries" aria-live="polite">
        {shown.map(r => (
          <li key={r.word}>
            <b lang="en">{r.word}</b><span className="hw-num">{r.percent.toFixed(1)}%</span>
            <Meter percent={r.percent} />
            <small>{comment(r)}{!r.same && ` · ${t(`${r.rank.toLocaleString()}위`, `rank ${r.rank.toLocaleString()}`)}`}</small>
          </li>
        ))}
      </ul>
    </section>
  )
}
