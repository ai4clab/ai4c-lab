'use client'

import { BASE_PATH } from '@/app/stk-7q4xm9vd/_lib/rules'
import { usePathname } from 'next/navigation'
import type { ReactNode } from 'react'

/** Hides the lab menu, footer and visit tracking on the temporary workshop game pages. */
export default function SiteChrome({ children }: { children: ReactNode }) {
  return usePathname()?.startsWith(BASE_PATH) ? null : <>{children}</>
}
