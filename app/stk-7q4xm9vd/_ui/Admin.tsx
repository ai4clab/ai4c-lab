'use client'

import { useState } from 'react'
import { BASE_PATH, FIRST_YEAR, SEED_MONEY, TICKETS_MAX, YEAR_COUNT, type AdminState, type Scene } from '../_lib/rules'
import { clock, errorCode, pct, post, tone, useCountdown, useGame, won } from './client'
import { useLang } from './i18n'
import { Change, LangToggle, PinForm } from './parts'

// Host page. Korean first with short English beside it, because only the host reads it.

const ROUND_OPTIONS = [180, 300, 600, 900, 0]

export default function Admin() {
  const { t, tx, err } = useLang()
  const { state, error, offset, accept, refresh } = useGame<AdminState>('admin')
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [typed, setTyped] = useState<string | null>(null)
  const left = useCountdown(state?.deadline, offset)

  if (error === 'auth') return <div className="ws-landing"><LangToggle /><div className="ws-landing-body"><PinForm onDone={refresh} /></div></div>
  if (!state) return <p className="ws-loading">{error ? err(error) : t('loading')}</p>

  const { phase, year, players, screen } = state
  const label = FIRST_YEAR + year
  const last = year === YEAR_COUNT - 1
  const finished = state.recaps.length
  const ticketText = typed ?? String(state.tickets)
  const ticketsOk = ticketText !== '' && Number(ticketText) <= TICKETS_MAX
  const waiting = players.filter(p => !p.submitted)

  const act = async (body: Record<string, unknown>) => {
    setBusy(true)
    setMessage('')
    try {
      accept(await post<AdminState>({ phase, year, ...body }))
    } catch (e) {
      setMessage(err(errorCode(e)))
      await refresh()
    }
    setBusy(false)
  }
  const ask = (question: string, body: Record<string, unknown>) => { if (window.confirm(question)) act(body) }

  const next = () => {
    if (phase === 'lobby') return ask(`참가자 ${players.length}명, 뉴스 보기권 1인당 ${Number(ticketText)}장으로 시작할까요?`, { action: 'next', tickets: Number(ticketText) })
    if (phase === 'invest' && waiting.length > 0) {
      return ask(`아직 제출하지 않은 사람: ${waiting.map(p => p.name).join(', ')}\n자동 투자로 처리하고 마감할까요?`, { action: 'next' })
    }
    act({ action: 'next' })
  }
  const nextLabel = {
    lobby: `게임 시작 (${FIRST_YEAR}년 투자)`,
    invest: `마감하고 ${label}년 결과 보기`,
    result: last ? '최종 결과 발표' : `다음 해 투자 진행 (${label + 1}년)`,
    final: '게임이 끝났습니다',
  }[phase]
  const show = (scene: Scene, y: number) => act({ action: 'screen', scene, year: y })
  const mainScene = { lobby: '입장 QR', invest: '투자 대기 화면', result: '대기 화면', final: '최종 시상' }[phase]
  // The year buttons keep the current kind of result, and open stock moves first.
  const sceneForYear: Scene = screen.scene === 'players' ? 'players' : 'stocks'

  return (
    <div className="ws-admin">
      <header className="ws-top">
        <div className="ws-top-row">
          <span className="ws-top-name">관리자 Host</span>
          <LangToggle />
        </div>
        <div className="ws-top-row">
          <div>
            <small>{{ lobby: '입장 대기 중', invest: '투자 진행 중', result: '결과 공개 중', final: '최종 결과' }[phase]}</small>
            <strong className="ws-num">{phase === 'lobby' ? `${players.length}명 입장` : `${label} (${year + 1}/${YEAR_COUNT})`}</strong>
          </div>
          {phase === 'invest' && (
            <div className="ws-top-year">
              <span className="ws-num">{state.submittedCount}/{players.length} 제출</span>
              {left !== null && <span className={`ws-num ws-timer${left <= 30 ? ' is-low' : ''}`}>{clock(left)}</span>}
            </div>
          )}
        </div>
      </header>
      {error && <p className="ws-offline" role="status">{t('offline')}</p>}

      <div className="ws-admin-grid">
        <div>
          <section className="ws-card">
            <h2>진행</h2>
            <button type="button" className="ws-btn ws-btn-main" disabled={busy || phase === 'final' || (phase === 'lobby' && (players.length === 0 || !ticketsOk))} onClick={next}>{nextLabel}</button>
            {message && <p className="ws-error" role="alert">{message}</p>}
            {phase === 'invest' && (
              <div className="ws-chips">
                <button type="button" disabled={busy} onClick={() => act({ action: 'timer', seconds: 60 })}>+1분</button>
                <button type="button" disabled={busy} onClick={() => act({ action: 'timer', seconds: 30 })}>+30초</button>
                <button type="button" disabled={busy || state.deadline === null} onClick={() => act({ action: 'timer', seconds: 0 })}>타이머 끄기</button>
              </div>
            )}
            {phase === 'lobby' && (
              <>
                <label className="ws-field">뉴스 보기권 (1인당, 게임 전체 {YEAR_COUNT}라운드에서 사용)
                  <input inputMode="numeric" autoComplete="off" value={ticketText} disabled={busy} onFocus={e => e.target.select()} onChange={e => setTyped(e.target.value.replace(/\D/g, '').slice(0, 3))} />
                </label>
                {!ticketsOk && <p className="ws-error" role="alert">0~{TICKETS_MAX} 사이의 숫자를 입력하세요.</p>}
              </>
            )}
            <label className="ws-field">라운드 제한 시간 (다음 라운드부터 적용)
              <select value={state.roundSeconds} disabled={busy} onChange={e => act({ action: 'round', seconds: Number(e.target.value) })}>
                {ROUND_OPTIONS.map(s => <option key={s} value={s}>{s ? `${s / 60}분` : '제한 없음'}</option>)}
              </select>
            </label>
          </section>

          <section className="ws-card">
            <div className="ws-row">
              <h2>중계 화면</h2>
              <a className="ws-link" href={`${BASE_PATH}/screen`} target="_blank" rel="noopener">새 창으로 열기 ↗</a>
            </div>
            <div className="ws-chips">
              <button type="button" aria-pressed={screen.scene === 'main'} disabled={busy} onClick={() => show('main', year)}>{mainScene}</button>
              <button type="button" aria-pressed={screen.scene === 'stocks'} disabled={busy || finished === 0} onClick={() => show('stocks', screen.scene === 'main' ? finished - 1 : screen.year)}>종목 변동</button>
              <button type="button" aria-pressed={screen.scene === 'players'} disabled={busy || finished === 0} onClick={() => show('players', screen.scene === 'main' ? finished - 1 : screen.year)}>개인별 자산</button>
            </div>
            {finished > 0 && (
              <>
                <h3>라운드별 결과 보기</h3>
                <div className="ws-chips">
                  {state.recaps.map((_, y) => (
                    <button key={y} type="button" aria-pressed={screen.scene !== 'main' && screen.year === y} disabled={busy} onClick={() => show(sceneForYear, y)}>{FIRST_YEAR + y}</button>
                  ))}
                </div>
              </>
            )}
            <label className="ws-check">
              <input type="checkbox" checked={state.rankingShown} disabled={busy || phase === 'final'} onChange={e => act({ action: 'ranking', show: e.target.checked })} />
              참가자 폰에도 중간 순위 공개
            </label>
          </section>

          <details className="ws-card">
            <summary>진행자 노트 (정답 포함, 화면 공유 주의)</summary>
            {phase !== 'lobby' && state.front && <p>1면: {tx(state.front)}</p>}
            {state.recaps.length > 0 && <p>해설: {tx(state.recaps[finished - 1])}</p>}
            <ul className="ws-list">
              {state.stocks.map(s => (
                <li key={s.id}><span>{tx(s.name)} = <b>{s.realName && tx(s.realName)}</b></span><span className="ws-num"><Change value={s.returns[finished - 1]} /></span></li>
              ))}
            </ul>
          </details>

          <details className="ws-card">
            <summary>되돌리기·초기화</summary>
            <div className="ws-stack">
              <button type="button" className="ws-btn" disabled={busy || phase === 'lobby'} onClick={() => ask('한 단계 이전으로 돌아갈까요? 제출 내역은 유지됩니다.', { action: 'back' })}>한 단계 이전으로</button>
              <button type="button" className="ws-btn" disabled={busy} onClick={() => ask('참가자는 그대로 두고 2010년부터 다시 시작할까요? 투자 기록은 모두 지워집니다.', { action: 'reset', keepPlayers: true })}>참가자 유지하고 새 게임</button>
              <button type="button" className="ws-btn ws-btn-danger" disabled={busy} onClick={() => ask('참가자와 투자 기록을 모두 지울까요? 되돌릴 수 없습니다.', { action: 'reset' })}>모두 지우기</button>
            </div>
          </details>
        </div>

        <section className="ws-card">
          <h2>참가자 상태</h2>
          {players.length === 0 && <p className="ws-dim">아직 입장한 참가자가 없습니다.</p>}
          <ul className="ws-players">
            {players.map(p => (
              <li key={p.id}>
                <div className="ws-row">
                  <span><i className={`ws-dot${p.online ? ' is-on' : ''}`} aria-hidden="true" /><b>{p.rank}위 {p.name}</b> <small className="ws-dim">{p.online ? '접속 중' : '화면 꺼짐'}</small></span>
                  <span className="ws-num"><b>{won(p.asset)}</b> <span className={tone(p.asset - SEED_MONEY)}>{pct((p.asset / SEED_MONEY - 1) * 100)}</span></span>
                </div>
                {phase !== 'lobby' && (
                  <p className="ws-hold">
                    {phase === 'invest' && <b className={p.submitted ? 'ws-ok' : 'ws-wait'}>{p.submitted ? '제출 완료' : '미제출'}</b>}
                    <span>보기권 {p.ticketsLeft}/{state.tickets}</span>
                    {p.auto && <b className="ws-wait">자동 투자</b>}
                    {p.alloc && state.stocks.filter(s => p.alloc![s.id]).map(s => <span key={s.id}>{tx(s.name)} {p.alloc![s.id]}%</span>)}
                  </p>
                )}
                <div className="ws-chips">
                  <button type="button" disabled={busy || p.accessReleased} onClick={() => ask(`${p.name}님이 같은 이름으로 다른 폰에서 다시 들어올 수 있게 할까요? 기존 폰은 접속이 끊깁니다.`, { action: 'release', id: p.id })}>{p.accessReleased ? '재입장 대기 중' : '재입장 허용'}</button>
                  <button type="button" disabled={busy} onClick={() => ask(`${p.name}님을 내보낼까요? 투자 기록도 지워집니다.`, { action: 'remove', id: p.id })}>내보내기</button>
                </div>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  )
}
