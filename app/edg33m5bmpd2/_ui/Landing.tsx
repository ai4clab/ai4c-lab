'use client'

import { useRouter } from 'next/navigation'
import { useState, type FormEvent } from 'react'
import { BASE_PATH, NAME_MAX, type PracticeResult } from '../_lib/rules'
import { PRACTICE, type Practice } from '../_lib/practice'
import { errorCode, post } from './client'
import { useT } from './i18n'
import { LangToggle, Meter, Rules, WordForm } from './parts'

export default function Landing({ room }: { room: string }) {
  const { t, err } = useT()
  const router = useRouter()
  const [name, setName] = useState('')
  const [code, setCode] = useState(room)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const enter = async (body: Record<string, unknown>) => {
    setBusy(true)
    setError('')
    try {
      await post({ ...body, name })
      router.push(`${BASE_PATH}/play`)
    } catch (e) {
      setError(err(errorCode(e)))
      setBusy(false)
    }
  }
  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (code) enter({ action: 'join', code })
    else setError(t('방 코드를 입력하거나 새 방을 만드세요.', 'Enter a room code or make a new room.'))
  }

  return (
    <div className="hw-landing">
      <div className="hw-landing-top"><LangToggle /></div>
      <header>
        <h1><span className="hw-redacted">HIDDEN</span> WORD</h1>
        <p>{t('내 단어는 숨기고, 남의 단어는 맞히세요. 2~6명, 영어 단어로 합니다.', 'Hide your word and find theirs. 2 to 6 players, in easy English.')}</p>
      </header>
      <form className="hw-card hw-enter" onSubmit={submit}>
        <label>
          <span>{t('이름', 'Your name')}</span>
          <input value={name} onChange={e => setName(e.target.value)} maxLength={NAME_MAX} autoComplete="off" />
        </label>
        <label>
          <span>{t('방 코드', 'Room code')}</span>
          <input
            className="hw-code-input" value={code} placeholder="ABCD" autoComplete="off" autoCapitalize="characters" spellCheck={false}
            onChange={e => setCode(e.target.value.replace(/[^a-z]/gi, '').slice(0, 4).toUpperCase())}
          />
        </label>
        {error && <p className="hw-error" role="alert">{error}</p>}
        <button className="hw-btn hw-btn-main" disabled={busy || !name.trim()}>{t('방에 들어가기', 'Join room')}</button>
        <button type="button" className="hw-btn" disabled={busy || !name.trim()} onClick={() => enter({ action: 'create' })}>{t('새 방 만들기', 'Make a new room')}</button>
      </form>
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
