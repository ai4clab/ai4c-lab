'use client'

import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react'
import type { Lang, Text } from '../_lib/rules'

const dict = {
  title: ['타임머신 투자왕', 'Time Machine Investor'],
  subtitle: ['과거로 돌아가 해마다 주식에 투자합니다. 마지막에 가장 부자인 사람이 승리!', 'Go back in time and invest year by year. The richest player at the end wins!'],
  asPlayer: ['참여자로 입장', 'Join as a player'],
  asAdmin: ['관리자로 입장', 'Enter as the host'],
  yourName: ['이름', 'Your name'],
  namePlaceholder: ['예: 민지', 'e.g. Alex'],
  yourTeam: ['우리 팀', 'Our team'],
  noTeam: ['진행자가 팀을 정하면 여기에 나옵니다.', 'Your team appears here when the host sets it.'],
  enter: ['입장하기', 'Enter'],
  pinLabel: ['관리자 PIN', 'Host PIN'],
  back: ['뒤로', 'Back'],
  totalAsset: ['총자산', 'Total assets'],
  waitStart: ['곧 시작합니다. 중계 화면을 봐주세요!', 'Starting soon. Watch the big screen!'],
  players: ['참가자', 'Players'],
  howTo: ['게임 방법', 'How to play'],
  rule1: ['모두 같은 돈으로 시작합니다. 해마다 투자 비율을 정해 제출하세요.', 'Everyone starts with the same money. Each year, set your percentages and submit.'],
  rule2: ['매해 총자산의 80% 이상을 투자해야 합니다.', 'Every year, invest at least 80% of your total assets.'],
  rule3: ['한 종목에 50% 이상 넣을 수 없습니다. (최대 49%)', 'You cannot put 50% or more in one stock. (49% at most)'],
  rule4: ['비밀 뉴스는 보기권을 써야 볼 수 있습니다. 1장에 뉴스 1개이고, 잠시 뒤 사라집니다. 보기권은 게임 전체에서 나눠 쓰니 아껴 쓰세요!', 'Secret news costs a ticket: 1 ticket shows 1 news card for a short time. Your tickets must last the whole game, so spend them wisely!'],
  rule5: ['제출하지 않으면 지난해 비중이 유지되고, 규칙에 맞게 자동 조정됩니다.', 'If you do not submit, last year’s holdings stay and are adjusted automatically to fit the rules.'],
  rule7: ['같은 팀은 각자 폰으로 같은 화면을 봅니다. 투자 비율은 함께 고치고, 한 명이 제출하면 팀 전체가 제출됩니다.', 'Teammates share one screen on their own phones. Edit together; one submit counts for the whole team.'],
  rule6: ['종목은 실제 기업입니다. 이름은 마지막에 공개됩니다.', 'The stocks are real companies. Their names are revealed at the end.'],
  headline: ['1면 · 모두 공개', 'Front page · public'],
  secretNews: ['비밀 뉴스', 'Secret news'],
  useTicket: ['보기권 쓰기', 'Use a ticket'],
  tickets: ['보기권', 'Tickets'],
  confirmTicket: ['보기권 1장을 쓸까요?', 'Use 1 ticket?'],
  ticketsLeft: ['남은 보기권', 'Tickets left:'],
  ticketUnit: ['장', ''],
  confirmYes: ['쓰기', 'Use'],
  cancel: ['취소', 'Cancel'],
  rounds: ['라운드', 'rounds'],
  openHint: ['뉴스 1개 · 10초 뒤 사라짐', '1 card · gone after 20 s'],
  newsGone: ['이미 본 뉴스', 'Already seen'],
  noTickets: ['보기권을 다 썼어요. 서로 물어보세요!', 'No tickets left. Ask others!'],
  allNews: ['올해 뉴스를 모두 봤어요', 'You saw all news this year'],
  newsLeft: ['초 뒤 사라짐', 's left'],
  portfolio: ['투자 비율 정하기', 'Set your investment'],
  clear: ['모두 0으로', 'Clear all'],
  invested: ['투자', 'Invested'],
  cash: ['현금', 'Cash'],
  submit: ['제출하기', 'Submit'],
  resubmit: ['다시 제출', 'Resubmit'],
  ready: ['제출할 수 있어요', 'Ready to submit'],
  submitted: ['제출 완료', 'Submitted'],
  submittedNote: ['마감 전까지 수정 가능', 'You can still edit'],
  needMore: ['80% 이상 투자하세요', 'Invest at least 80%'],
  tooMuch: ['한 종목은 49%까지', '49% max per stock'],
  over: ['합계 100% 초과', 'Total is over 100%'],
  timeUp: ['시간 종료', 'Time’s up'],
  timeUpNote: ['진행자 마감 대기 중', 'Waiting for the host'],
  notListed: ['아직 상장 전', 'Not listed yet'],
  KR: ['국내', 'Korea'],
  US: ['해외', 'US'],
  yearResult: ['년 결과', ' results'],
  autoNote: ['제출하지 않아 자동으로 투자되었습니다.', 'You did not submit, so it was invested automatically.'],
  joinedLate: ['다음 라운드부터 참여합니다.', 'You join from the next round.'],
  stock: ['종목', 'Stock'],
  weight: ['비중', 'Weight'],
  change: ['등락률', 'Change'],
  profit: ['손익', 'Profit'],
  allStocks: ['전체 종목', 'All stocks'],
  waitNext: ['곧 다음 해로 넘어갑니다.', 'The next year starts soon.'],
  ranking: ['중간 순위', 'Ranking so far'],
  finalRanking: ['최종 순위', 'Final ranking'],
  me: ['나', 'me'],
  reveal: ['종목의 정체', 'The companies behind the stocks'],
  offline: ['연결이 끊겼습니다. 다시 연결하는 중…', 'Connection lost. Reconnecting…'],
  loading: ['불러오는 중…', 'Loading…'],
  rankUnit: ['위', ''],
  errName: ['이름을 1~16자로 입력하세요.', 'Enter a name of 1 to 16 characters.'],
  errTaken: ['이미 사용 중인 이름입니다. 폰을 바꿨다면 진행자에게 ‘재입장 허용’을 요청하세요.', 'This name is taken. If you changed phones, ask the host to allow you back in.'],
  errPin: ['PIN이 맞지 않습니다.', 'Wrong PIN.'],
  errLocked: ['시도가 너무 많습니다. 10분 뒤 다시 시도하세요.', 'Too many tries. Try again in 10 minutes.'],
  errClosed: ['이번 라운드는 마감되었습니다.', 'This round is closed.'],
  errOver: ['게임이 이미 끝났습니다.', 'The game is already over.'],
  errFull: ['참가 인원이 가득 찼습니다.', 'The game is full.'],
  errStale: ['다른 화면에서 이미 진행되었습니다. 현재 상태를 확인하세요.', 'Already moved on from another screen. Check the current step.'],
  errStore: ['게임 저장소(Redis)가 연결되지 않았습니다.', 'The game store (Redis) is not connected.'],
  errKey: ['시나리오 키(WORKSHOP_DATA_KEY)가 없거나 잘못되었습니다.', 'The scenario key (WORKSHOP_DATA_KEY) is missing or wrong.'],
  errServer: ['잠시 문제가 생겼습니다. 다시 시도하세요.', 'Something went wrong. Please try again.'],
} satisfies Record<string, [string, string]>

export type Key = keyof typeof dict

const ERRORS: Record<string, Key> = {
  name: 'errName', taken: 'errTaken', pin: 'errPin', locked: 'errLocked', closed: 'errClosed', over: 'errOver',
  full: 'errFull', stale: 'errStale', store: 'errStore', key: 'errKey', min: 'needMore', max: 'tooMuch', tickets: 'noTickets',
}

type Value = { lang: Lang; setLang: (l: Lang) => void; t: (k: Key) => string; tx: (v: Text) => string; err: (code: string) => string }
const Ctx = createContext<Value | null>(null)

export function LangProvider({ children }: { children: ReactNode }) {
  const [lang, set] = useState<Lang>('ko')
  useEffect(() => {
    let saved: string | null = null
    try { saved = localStorage.getItem('ws-lang') } catch { /* private mode */ }
    set(saved === 'ko' || saved === 'en' ? saved : navigator.language.toLowerCase().startsWith('ko') ? 'ko' : 'en')
  }, [])
  useEffect(() => { document.documentElement.lang = lang }, [lang])
  const setLang = useCallback((l: Lang) => {
    set(l)
    try { localStorage.setItem('ws-lang', l) } catch { /* private mode */ }
  }, [])
  const t = (k: Key) => dict[k][lang === 'ko' ? 0 : 1]
  return <Ctx.Provider value={{ lang, setLang, t, tx: v => v[lang], err: c => t(ERRORS[c] ?? 'errServer') }}>{children}</Ctx.Provider>
}

export function useLang() {
  const v = useContext(Ctx)
  if (!v) throw new Error('LangProvider is missing')
  return v
}
