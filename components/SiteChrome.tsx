'use client'

import { usePathname } from 'next/navigation'
import type { ReactNode } from 'react'

/** Pages of the games, which only people with the link know. If one game is removed, keep this file for the other. */
const GAMES = ['/w1n73r-w0rk5hop', '/edg33m5bmpd2']

/** Hides the lab menu, footer and visit tracking on the game pages. */
export default function SiteChrome({ children }: { children: ReactNode }) {
  const path = usePathname()
  return GAMES.some(g => path?.startsWith(g)) ? null : <>{children}</>
}
