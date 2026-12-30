'use client'

import { usePathname } from 'next/navigation'
import type { ReactNode } from 'react'

/** Hides the lab menu, footer and visit tracking on the temporary workshop game pages. */
export default function SiteChrome({ children }: { children: ReactNode }) {
  return usePathname()?.startsWith('/w1n73r-w0rk5hop') ? null : <>{children}</>
}
