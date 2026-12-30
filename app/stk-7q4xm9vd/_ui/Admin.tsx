'use client'

import { useState } from 'react'
import { BASE_PATH, FIRST_YEAR, LAST_YEAR, SEED_MONEY, TEAMS_MAX, TICKETS_MAX, sideName, type AdminPlayer, type AdminState, type Person, type Scene } from '../_lib/rules'
import { clock, errorCode, pct, post, signedWon, tone, useCountdown, useGame, won } from './client'
import { useLang } from './i18n'
import { Change, LangToggle, PinForm } from './parts'

// Host page. Korean first with short English beside it, because only the host reads it.

const ROUND_OPTIONS = [180, 300, 600, 900, 0]
const YEARS = Array.from({ length: LAST_YEAR - FIRST_YEAR + 1 }, (_, i) => FIRST_YEAR + i)
const ticketCount = (text: string) => (text !== '' && Number(text) <= TICKETS_MAX ? Number(text) : null)

type Act = (body: Record<string, unknown>) => void

/** A number saved with the button, or with − and + right away. */
function Tickets({ player, busy, act }: { player: AdminPlayer; busy: boolean; act: Act }) {
  const [typed, setTyped] = useState<string | null>(null)
  const count = typed === null ? null : ticketCount(typed)
  const save = (n: number) => {
    setTyped(null)
    if (n !== player.ticketsLeft) act({ action: 'tickets', id: player.id, count: n })
  }
  return (
    <div className="ws-give">
      <span>남은 보기권</span>
      <button type="button" aria-label={`${sideName(player, 'ko')} 보기권 1장 빼기`} disabled={busy || player.ticketsLeft === 0} onClick={() => save(player.ticketsLeft - 1)}>−</button>
      <input inputMode="numeric" autoComplete="off" aria-label={`${sideName(player, 'ko')} 남은 보기권`} value={typed ?? player.ticketsLeft} disabled={busy} onFocus={e => e.target.select()} onChange={e => setTyped(e.target.value.replace(/\D/g, '').slice(0, 2))} onKeyDown={e => { if (e.key === 'Enter' && count !== null) save(count) }} />
      <button type="button" aria-label={`${sideName(player, 'ko')} 보기권 1장 더하기`} disabled={busy || player.ticketsLeft >= TICKETS_MAX} onClick={() => save(player.ticketsLeft + 1)}>+</button>
      {typed !== null && <button type="button" className="is-save" disabled={busy || count === null} onClick={() => save(count!)}>저장</button>}
    </div>
  )
}

/** How the player did in the last finished round, stock by stock until the next round opens. */
function Round({ state, player }: { state: AdminState; player: AdminPlayer }) {
  const { tx } = useLang()
  const round = state.recaps.length - 1
  if (player.history.length < 2) return null
  const [before, after] = player.history.slice(-2)
  const alloc = state.phase === 'invest' ? null : player.alloc
  return (
    <div className="ws-round ws-num">
      <p>
        <b>{state.start + round}년 결과</b> <b className={tone(after - before)}>{pct((after / before - 1) * 100)} ({signedWon(after - before)})</b>
        {player.auto && <b className="ws-wait"> 자동 투자</b>}
      </p>
      {alloc && (
        <ul>
          {state.stocks.filter(s => alloc[s.id]).map(s => {
            const change = s.returns[round] ?? 0
            const profit = (before * alloc[s.id] * change) / 10_000
            return <li key={s.id}><span>{tx(s.name)} {alloc[s.id]}%</span><span className={tone(change)}>{pct(change)}</span><span className={tone(profit)}>{signedWon(profit)}</span></li>
          })}
        </ul>
      )}
    </div>
  )
}

/** Everyone who joined, with the team buttons. */
function People({ state, busy, act, ask }: { state: AdminState; busy: boolean; act: Act; ask: (question: string, body: Record<string, unknown>) => void }) {
  const { people, phase } = state
  const used = people.map(p => p.team)
  // One unused team more than needed, and at least three.
  const teams = Array.from({ length: TEAMS_MAX }, (_, i) => i + 1).filter(n => (phase === 'lobby' ? n <= Math.max(3, Math.max(0, ...used) + 1) : used.includes(n)))
  const assign = (p: Person, team: number) => {
    const body = { action: 'team', id: p.id, team }
    const alone = p.team === 0 || used.filter(n => n === p.team).length === 1
    if (phase !== 'lobby' && alone) ask(`${p.name}님을 ${team}팀에 넣을까요? 지금까지 ${p.team ? `${p.team}팀` : '혼자'} 투자한 기록은 지워집니다.`, body)
    else act(body)
  }
  return (
    <ul className="ws-players">
      {people.map(p => (
        <li key={p.id}>
          <div className="ws-row">
            <span><i className={`ws-dot${p.online ? ' is-on' : ''}`} aria-hidden="true" /><b>{p.name}</b> <small className="ws-dim">{p.online ? '접속 중' : '화면 꺼짐'}</small></span>
            <div className="ws-chips" role="group" aria-label={`${p.name} 팀`}>
              {(phase === 'lobby' || p.team === 0) && <button type="button" aria-pressed={p.team === 0} disabled={busy} onClick={() => assign(p, 0)}>혼자</button>}
              {teams.map(n => <button key={n} type="button" aria-pressed={p.team === n} disabled={busy} onClick={() => assign(p, n)}>{n}팀</button>)}
            </div>
          </div>
          <div className="ws-chips">
            <button type="button" disabled={busy || p.accessReleased} onClick={() => ask(`${p.name}님이 같은 이름으로 다른 폰에서 다시 들어올 수 있게 할까요? 기존 폰은 접속이 끊깁니다.`, { action: 'release', id: p.id })}>{p.accessReleased ? '재입장 대기 중' : '재입장 허용'}</button>
            <button type="button" disabled={busy} onClick={() => ask(`${p.name}님을 내보낼까요?${p.team === 0 ? ' 투자 기록도 지워집니다.' : ' 팀에 남은 사람이 없으면 팀의 투자 기록도 지워집니다.'}`, { action: 'remove', id: p.id })}>내보내기</button>
          </div>
        </li>
      ))}
    </ul>
  )
}

export default function Admin() {
  const { t, tx, err } = useLang()
  const { state, error, offset, accept, refresh } = useGame<AdminState>('admin')
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [typed, setTyped] = useState<string | null>(null)
  const left = useCountdown(state?.deadline, offset)

  if (error === 'auth') return <div className="ws-landing"><LangToggle /><div className="ws-landing-body"><PinForm onDone={refresh} /></div></div>
  if (!state) return <p className="ws-loading">{error ? err(error) : t('loading')}</p>

  const { phase, year, players, people, screen } = state
  const end = state.start + state.rounds - 1
  const label = state.start + year
  const last = year === state.rounds - 1
  const finished = state.recaps.length
  const ticketText = typed ?? String(state.tickets)
  const everyone = ticketCount(ticketText)
  const waiting = players.filter(p => !p.submitted)

  const act: Act = async body => {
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
    if (phase === 'lobby') {
      const alone = players.filter(p => p.team === 0)
      const lines = [...players].sort((a, b) => (a.team || 99) - (b.team || 99)).map(p => `${p.team ? `${sideName(p, 'ko')} (${p.members.join(', ')})` : `${p.name} 혼자`}: 보기권 ${p.ticketsLeft}장`)
      const forgotten = alone.length > 0 && alone.length < players.length ? `\n\n※ 팀이 없는 사람: ${alone.map(p => p.name).join(', ')}` : ''
      return ask(`${state.start}~${end}년, ${state.rounds}라운드로 시작할까요?\n\n${lines.join('\n')}${forgotten}`, { action: 'next' })
    }
    if (phase === 'invest' && waiting.length > 0) {
      return ask(`아직 제출하지 않은 팀: ${waiting.map(p => sideName(p, 'ko')).join(', ')}\n자동 투자로 처리하고 마감할까요?`, { action: 'next' })
    }
    act({ action: 'next' })
  }
  const nextLabel = {
    lobby: `게임 시작 (${state.start}년 투자)`,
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
            <strong className="ws-num">{phase === 'lobby' ? `${people.length}명 입장` : `${label} (${year + 1}/${state.rounds})`}</strong>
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
            <button type="button" className="ws-btn ws-btn-main" disabled={busy || phase === 'final' || (phase === 'lobby' && players.length === 0)} onClick={next}>{nextLabel}</button>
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
                <div className="ws-field">
                  <span>투자 기간 <small className="ws-dim ws-num">{state.rounds}라운드{state.roundSeconds > 0 && ` · 최대 약 ${Math.ceil((state.rounds * state.roundSeconds) / 360) / 10}시간`}</small></span>
                  <span className="ws-years">
                    <select aria-label="시작 연도" value={state.start} disabled={busy} onChange={e => { const start = Number(e.target.value); act({ action: 'years', start, end: Math.max(start, end) }) }}>
                      {YEARS.map(y => <option key={y}>{y}</option>)}
                    </select>
                    ~
                    <select aria-label="끝 연도" value={end} disabled={busy} onChange={e => act({ action: 'years', start: state.start, end: Number(e.target.value) })}>
                      {YEARS.filter(y => y >= state.start).map(y => <option key={y}>{y}</option>)}
                    </select>
                  </span>
                </div>
                <div className="ws-field">
                  <label htmlFor="ws-everyone">뉴스 보기권 모두 똑같이 <small className="ws-dim">0~{TICKETS_MAX}장, 팀마다 다르게 줄 때는 팀 상태에서 조정</small></label>
                  <span className="ws-years">
                    <input id="ws-everyone" inputMode="numeric" autoComplete="off" value={ticketText} disabled={busy} onFocus={e => e.target.select()} onChange={e => setTyped(e.target.value.replace(/\D/g, '').slice(0, 2))} />
                    <button type="button" className="ws-btn ws-btn-small" disabled={busy || everyone === null} onClick={() => { setTyped(null); act({ action: 'tickets', count: everyone }) }}>모두 적용</button>
                  </span>
                </div>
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
              <button type="button" aria-pressed={screen.scene === 'players'} disabled={busy || finished === 0} onClick={() => show('players', screen.scene === 'main' ? finished - 1 : screen.year)}>자산 변동</button>
            </div>
            {finished > 0 && (
              <>
                <h3>라운드별 결과 보기</h3>
                <div className="ws-chips">
                  {state.recaps.map((_, y) => (
                    <button key={y} type="button" aria-pressed={screen.scene !== 'main' && screen.year === y} disabled={busy} onClick={() => show(sceneForYear, y)}>{state.start + y}</button>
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
              <button type="button" className="ws-btn" disabled={busy} onClick={() => ask('참가자와 팀은 그대로 두고 처음부터 다시 시작할까요? 투자 기록은 모두 지워집니다. 연도와 보기권은 시작 전에 바꿀 수 있습니다.', { action: 'reset', keepPlayers: true })}>참가자 유지하고 새 게임</button>
              <button type="button" className="ws-btn ws-btn-danger" disabled={busy} onClick={() => ask('참가자와 투자 기록을 모두 지울까요? 되돌릴 수 없습니다.', { action: 'reset' })}>모두 지우기</button>
            </div>
          </details>
        </div>

        <div>
          {phase === 'lobby' && (
            <section className="ws-card">
              <h2>참가자와 팀 나누기</h2>
              {people.length === 0 ? <p className="ws-dim">아직 입장한 참가자가 없습니다.</p> : <People state={state} busy={busy} act={act} ask={ask} />}
            </section>
          )}
          {players.length > 0 && (
            <section className="ws-card">
              <h2>팀 상태</h2>
              <ul className="ws-players">
                {players.map(p => (
                  <li key={p.id}>
                    <div className="ws-row">
                      <span><b>{phase !== 'lobby' && `${p.rank}위 `}{sideName(p, 'ko')}</b>{p.team > 0 && <small className="ws-dim"> {p.members.join(', ')}</small>}</span>
                      <span className="ws-num"><b>{won(p.asset)}</b> <small className="ws-dim">누적</small> <span className={tone(p.asset - SEED_MONEY)}>{pct((p.asset / SEED_MONEY - 1) * 100)}</span></span>
                    </div>
                    <Round state={state} player={p} />
                    {phase === 'invest' && (
                      <p className="ws-hold">
                        <b className={p.submitted ? 'ws-ok' : 'ws-wait'}>{p.submitted ? '제출 완료' : '미제출'}</b>
                        {p.alloc && state.stocks.filter(s => p.alloc![s.id]).map(s => <span key={s.id}>{tx(s.name)} {p.alloc![s.id]}%</span>)}
                      </p>
                    )}
                    {phase !== 'final' && <Tickets player={p} busy={busy} act={act} />}
                  </li>
                ))}
              </ul>
            </section>
          )}
          {phase !== 'lobby' && (
            <details className="ws-card">
              <summary>참가자 {people.length}명 (재입장, 팀에 추가)</summary>
              <People state={state} busy={busy} act={act} ask={ask} />
            </details>
          )}
        </div>
      </div>
    </div>
  )
}
