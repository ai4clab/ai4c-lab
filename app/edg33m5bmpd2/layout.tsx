import type { Metadata, Viewport } from 'next'
import { LangProvider } from './_ui/i18n'
import './hidden-word.css'

// Hidden word game for 2 to 6 phones. It shares nothing with the workshop investing game except the Redis database.
// To remove it: delete this folder, scripts/hidden-word-data.py and its path in components/SiteChrome.tsx.

export const metadata: Metadata = {
  title: { absolute: '히든 워드 | Hidden Word' },
  description: 'Hidden word game',
  robots: { index: false, follow: false },
}

export const viewport: Viewport = { width: 'device-width', initialScale: 1, viewportFit: 'cover', interactiveWidget: 'resizes-content', themeColor: '#0e3b34' }

export default function HiddenWordLayout({ children }: { children: React.ReactNode }) {
  return <LangProvider><div className="hw">{children}</div></LangProvider>
}
