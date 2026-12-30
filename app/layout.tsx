import type { Metadata } from 'next'
import Image from 'next/image'
// Fonts are bundled from npm packages (no network access needed at build time,
// no render-blocking request to Google Fonts). Each CSS file splits glyphs into
// unicode-range chunks, so browsers download only the characters a page uses.
import '@fontsource/barlow-condensed/latin-500.css'
import '@fontsource/barlow-condensed/latin-600.css'
import '@fontsource/barlow-condensed/latin-700.css'
import '@fontsource/noto-sans-kr/400.css'
import '@fontsource/noto-sans-kr/500.css'
import '@fontsource/noto-sans-kr/700.css'
import 'pretendard/dist/web/variable/pretendardvariable-dynamic-subset.css'
import './globals.css'
import Nav from '@/components/Nav'
import Analytics from '@/components/Analytics'
import SiteChrome from '@/components/SiteChrome'

const MAP_URL = `https://map.naver.com/p/search/${encodeURIComponent('한양대학교 과학기술관')}`

export const metadata: Metadata = {
  title: {
    default: '한양대학교 AI4C Lab',
    template: '%s | AI4C Lab',
  },
  description: 'AI for Construction Laboratory',
  icons: {
    icon: '/src/logo4.png',
    shortcut: '/src/logo4.png',
    apple: '/src/logo4.png',
  },
  metadataBase: new URL('https://ai4c.hanyang.ac.kr'),
  openGraph: {
    title: '한양대학교 건설인공지능연구실',
    description: 'AI for Construction Laboratory',
    url: 'https://ai4c.hanyang.ac.kr',
    siteName: '한양대학교 건설인공지능연구실',
    type: 'website',
    images: [
      {
        url: '/src/og-image.png',
        width: 1200,
        height: 630,
        alt: 'AI4C Lab',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'AI4C Lab',
    description: 'AI for Construction Laboratory',
    images: ['/src/og-image.png'],
  },
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ko">
      <body>
        <SiteChrome>
          <Analytics />
          <Nav />
        </SiteChrome>
        <main>{children}</main>
        <SiteChrome>
          <footer className="border-t border-border mt-24 py-10 px-8">
            <div className="max-w-6xl mx-auto flex flex-col md:flex-row justify-between items-start gap-6">
              <div className="flex items-center gap-4">
                <Image src="/src/footer-logo.png" alt="AI4C Lab logo" width={120} height={56} className="shrink-0" unoptimized />
                <div>
                  <span className="font-display text-xl text-accent">AI4C Lab</span>
                  <p className="text-muted text-sm mt-1 font-sans">한양대학교 건축공학부 건설인공지능연구실</p>
                </div>
              </div>
              <address className="not-italic text-muted text-sm font-sans space-y-1.5 md:text-right">
                <p>
                  <span className="sr-only">주소: </span>
                  서울특별시 성동구 왕십리로 222{' '}
                  <span className="whitespace-nowrap">한양대학교 과학기술관 608-2</span>{' '}
                  <a href={MAP_URL} target="_blank" rel="noopener noreferrer" className="whitespace-nowrap underline underline-offset-2 hover:text-accent">
                    지도 보기<span className="sr-only"> (새 창)</span> ↗
                  </a>
                </p>
                <p>
                  TEL{' '}
                  <a href="tel:+82222200327" className="hover:text-accent">02-2220-0327</a>
                </p>
                <p className="pt-2 text-xs">
                  © {new Date().getFullYear()} AI4C Lab. All rights reserved.
                  <span className="mx-2" aria-hidden="true">·</span>
                  <span className="whitespace-nowrap">이메일 무단수집거부</span>
                </p>
              </address>
            </div>
          </footer>
        </SiteChrome>
      </body>
    </html>
  )
}
