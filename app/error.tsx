'use client'

import Link from 'next/link'
import { useEffect } from 'react'
import { trackEvent } from '@/lib/analytics'

// Shown when a page fails to render, e.g. when the Notion API is unreachable.
export default function Error({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error)
    trackEvent('exception', { description: error.digest ? `render_error ${error.digest}` : 'render_error', fatal: false, page_path: window.location.pathname })
  }, [error])

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-8 pt-24 pb-20">
      <p className="font-sans text-xs tracking-[0.15em] uppercase mb-4 text-highlight">Error</p>
      <h1 className="font-display text-5xl md:text-6xl text-accent mb-6">Something went wrong</h1>
      <p className="text-muted mb-10">페이지를 불러오는 중 문제가 발생했습니다. 잠시 후 다시 시도해 주세요.</p>
      <div className="flex flex-wrap gap-3">
        <button type="button" onClick={reset} className="px-5 py-2.5 text-sm tracking-[0.05em] text-white bg-accent transition-colors hover:bg-accent-hover">
          다시 시도
        </button>
        <Link href="/" className="px-5 py-2.5 text-sm tracking-[0.05em] border border-ink text-ink transition-colors hover:bg-hover-tint">
          홈으로
        </Link>
      </div>
    </div>
  )
}
