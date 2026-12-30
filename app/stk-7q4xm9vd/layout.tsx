import type { Metadata, Viewport } from 'next'
import { notFound } from 'next/navigation'
import { gameEnabled } from './_lib/auth'
import { LangProvider } from './_ui/i18n'
import './workshop.css'

// Temporary workshop game. To remove it: delete this folder and its path in components/SiteChrome.tsx
// (and its use in app/layout.tsx), scripts/workshop-scenario.mjs, then the Redis
// store, WORKSHOP_ADMIN_PIN and WORKSHOP_DATA_KEY in Vercel.

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: { absolute: '타임머신 투자왕 | Workshop game' },
  description: 'Workshop game',
  robots: { index: false, follow: false },
}

export const viewport: Viewport = { width: 'device-width', initialScale: 1, viewportFit: 'cover', interactiveWidget: 'resizes-content', themeColor: '#15181d' }

export default function WorkshopLayout({ children }: { children: React.ReactNode }) {
  if (!gameEnabled()) notFound()
  return (
    <LangProvider>
      <div className="ws">{children}</div>
    </LangProvider>
  )
}
