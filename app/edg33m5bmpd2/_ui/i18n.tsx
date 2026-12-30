'use client'

import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'

export type Lang = 'ko' | 'en'
const Ctx = createContext<{ lang: Lang; setLang: (l: Lang) => void }>({ lang: 'ko', setLang: () => {} })

export function LangProvider({ children }: { children: ReactNode }) {
  const [lang, set] = useState<Lang>('ko')
  useEffect(() => {
    let saved: string | null = null
    try { saved = localStorage.getItem('hw-lang') } catch { /* private mode */ }
    set(saved === 'ko' || saved === 'en' ? saved : navigator.language.toLowerCase().startsWith('ko') ? 'ko' : 'en')
  }, [])
  useEffect(() => { document.documentElement.lang = lang }, [lang])
  const setLang = (l: Lang) => {
    set(l)
    try { localStorage.setItem('hw-lang', l) } catch { /* private mode */ }
  }
  return <Ctx.Provider value={{ lang, setLang }}>{children}</Ctx.Provider>
}

const ERRORS: Record<string, [string, string]> = {
  name: ['이름을 1~12자로 입력하세요.', 'Enter a name of 1 to 12 characters.'],
  taken: ['이미 있는 이름이에요. 다른 이름을 써 주세요.', 'That name is taken. Try another one.'],
  started: ['게임이 진행 중이에요. 중계 스크린이나 방장이 대기실로 돌리면 들어올 수 있어요.', 'A game is on. You can join once the big screen or the host goes back to the lobby.'],
  full: ['자리가 다 찼어요. (최대 6명)', 'The game is full (6 players).'],
  few: ['2명 이상 모여야 시작할 수 있어요.', 'You need at least 2 players.'],
  envelope: ['다른 사람이 먼저 골랐어요.', 'Someone else took that one.'],
  unknown: ['사전에 없는 단어예요. 철자를 확인하세요.', 'Not in the dictionary. Check the spelling.'],
  answer: ['정답이 들어간 단어는 힌트로 쓸 수 없어요.', 'A hint cannot contain the answer.'],
  repeat: ['이미 쓴 단어예요.', 'You already used that word.'],
  late: ['이미 다음 단계로 넘어갔어요.', 'The game has already moved on.'],
  auth: ['게임에서 나온 상태예요. 다시 입장하세요.', 'You are not in the game. Join again.'],
  paused: ['일시정지 중이에요.', 'The game is paused.'],
  playing: ['게임 중에는 나갈 수 없어요.', 'You cannot leave during a game.'],
  store: ['서버 저장소가 아직 연결되지 않았어요.', 'The server storage is not connected yet.'],
}

export function useT() {
  const { lang, setLang } = useContext(Ctx)
  const t = (ko: string, en: string) => (lang === 'ko' ? ko : en)
  const err = (code: string) => t(...(ERRORS[code] ?? ['연결이 불안정해요. 다시 시도하세요.', 'Connection problem. Try again.']))
  return { lang, setLang, t, err }
}
