'use client'

import { useRouter } from 'next/navigation'
import { useState, type FormEvent } from 'react'
import { BASE_PATH, NAME_MAX } from '../_lib/rules'
import { errorCode, post } from './client'
import { useLang } from './i18n'
import { LangToggle, PinForm } from './parts'

export default function Landing() {
  const { t, err } = useLang()
  const router = useRouter()
  const [view, setView] = useState<'choose' | 'player' | 'admin'>('choose')
  const [name, setName] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const join = async (e: FormEvent) => {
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
    <div className="ws-landing">
      <LangToggle />
      <div className="ws-landing-body">
        <p className="ws-landing-years" aria-hidden="true">2010<i>→</i>2021</p>
        <h1>{t('title')}</h1>
        <p className="ws-landing-sub">{t('subtitle')}</p>
        {view === 'choose' && (
          <div className="ws-stack">
            <button type="button" className="ws-btn ws-btn-main" onClick={() => setView('player')}>{t('asPlayer')}</button>
            <button type="button" className="ws-btn" onClick={() => setView('admin')}>{t('asAdmin')}</button>
          </div>
        )}
        {view === 'player' && (
          <form className="ws-form" onSubmit={join}>
            <label htmlFor="ws-name">{t('yourName')}</label>
            <input id="ws-name" value={name} maxLength={NAME_MAX} placeholder={t('namePlaceholder')} autoComplete="off" autoFocus onChange={e => setName(e.target.value)} />
            {error && <p className="ws-error" role="alert">{error}</p>}
            <button className="ws-btn ws-btn-main" disabled={busy || !name.trim()}>{t('enter')}</button>
          </form>
        )}
        {view === 'admin' && <PinForm onDone={() => router.push(`${BASE_PATH}/admin`)} />}
        {view !== 'choose' && <button type="button" className="ws-link" onClick={() => { setView('choose'); setError('') }}>← {t('back')}</button>}
      </div>
    </div>
  )
}
