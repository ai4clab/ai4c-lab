'use client'

import Script from 'next/script'
import { Suspense, useEffect } from 'react'
import { usePathname, useSearchParams } from 'next/navigation'
import { GA_ENABLED, GA_MEASUREMENT_ID, initAnalytics, trackEvent } from '@/lib/analytics'

// Query parameters that only reflect filter state (publications search/filters).
// Changing them is reported as `search` / `ui_change` events, not as a new page view.
const NON_PAGE_PARAMS = ['q', 'topic', 'year']
const SCROLL_THRESHOLDS = [25, 50, 75, 100]

function pageKey(pathname: string, params: URLSearchParams): string {
  const kept = new URLSearchParams(params)
  NON_PAGE_PARAMS.forEach(p => kept.delete(p))
  const qs = kept.toString()
  return qs ? `${pathname}?${qs}` : pathname
}

// ── Page views, time on page, scroll depth ────────────────────────────────

function PageTracker() {
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const key = pageKey(pathname, new URLSearchParams(searchParams.toString()))

  useEffect(() => {
    const pagePath = key
    // Captured now: by the time this effect is cleaned up, the next page's title is already set.
    const pageTitle = document.title
    trackEvent('page_view', {
      page_path: pagePath,
      page_location: window.location.href,
      page_title: pageTitle,
    })

    // Time on page: only time the tab is visible counts. Each time the page is hidden
    // or left, the time since the last report is sent, so per-page totals are the sum
    // of `engagement_seconds`.
    let visibleSince: number | null = document.visibilityState === 'visible' ? performance.now() : null
    let pendingMs = 0
    const reportTime = (reason: string) => {
      if (visibleSince !== null) {
        pendingMs += performance.now() - visibleSince
        visibleSince = document.visibilityState === 'visible' && reason !== 'navigate' ? performance.now() : null
      }
      const seconds = Math.round(pendingMs / 1000)
      if (seconds < 1) return
      pendingMs = 0
      trackEvent('page_time', { page_path: pagePath, page_title: pageTitle, engagement_seconds: seconds, reason })
    }
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') reportTime('hidden')
      else visibleSince = performance.now()
    }

    // Scroll depth: each threshold is reported once per page view.
    const reached = new Set<number>()
    let frame = 0
    const checkScroll = () => {
      frame = 0
      const doc = document.documentElement
      if (doc.scrollHeight <= window.innerHeight + 50) return // page does not scroll
      const percent = ((window.scrollY + window.innerHeight) / doc.scrollHeight) * 100
      for (const t of SCROLL_THRESHOLDS) {
        if (percent >= t - 1 && !reached.has(t)) {
          reached.add(t)
          trackEvent('scroll_depth', { page_path: pagePath, percent_scrolled: t })
        }
      }
    }
    const onScroll = () => { if (!frame) frame = requestAnimationFrame(checkScroll) }
    const onPageHide = () => reportTime('leave')

    document.addEventListener('visibilitychange', onVisibility)
    window.addEventListener('pagehide', onPageHide)
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => {
      reportTime('navigate')
      document.removeEventListener('visibilitychange', onVisibility)
      window.removeEventListener('pagehide', onPageHide)
      window.removeEventListener('scroll', onScroll)
      if (frame) cancelAnimationFrame(frame)
    }
  }, [key])

  return null
}

// ── Every link / button click and select change ───────────────────────────
// Delegated from the document, so new buttons are tracked without extra code.
// Optional markup hooks:
//   data-analytics-label="..."    overrides the label sent to GA
//   data-analytics-section="..."  names the page area (hero, news, footer, ...)
//   data-analytics-ignore         skips the element

const CLICKABLE = 'a[href], button, [role="button"], [role="tab"], summary'

function labelOf(el: Element): string {
  const explicit = el.getAttribute('data-analytics-label') || el.getAttribute('aria-label')
  if (explicit) return explicit
  // Cards wrap a whole block in a link: its heading is the meaningful part.
  const heading = el.querySelector('h1, h2, h3, h4')
  const text = (heading ?? el).textContent?.trim()
  if (text) return text
  return el.getAttribute('title') || el.querySelector('img')?.getAttribute('alt') || el.tagName.toLowerCase()
}

function sectionOf(el: Element): string {
  const marked = el.closest('[data-analytics-section]')
  if (marked) return marked.getAttribute('data-analytics-section') || ''
  const landmark = el.closest('header, nav, footer, aside')
  return landmark ? landmark.tagName.toLowerCase() : 'main'
}

function describeLink(a: HTMLAnchorElement): { link_type: string; link_url?: string } {
  const href = a.getAttribute('href') || ''
  // Never send the address itself (personal data).
  if (href.startsWith('mailto:')) return { link_type: 'email' }
  if (href.startsWith('tel:')) return { link_type: 'phone' }
  try {
    const url = new URL(href, window.location.href)
    if (url.origin === window.location.origin) return { link_type: 'internal', link_url: url.pathname + url.search }
    return { link_type: 'outbound', link_url: url.href }
  } catch {
    return { link_type: 'other' }
  }
}

function InteractionTracker() {
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      const el = (e.target as Element | null)?.closest?.(CLICKABLE)
      if (!el || el.closest('[data-analytics-ignore]')) return
      const isLink = el instanceof HTMLAnchorElement
      const link = isLink ? describeLink(el) : null
      const label = labelOf(el)
      const section = sectionOf(el)

      trackEvent('ui_click', {
        element_type: isLink ? 'link' : el.getAttribute('role') === 'tab' ? 'tab' : 'button',
        element_label: label,
        page_section: section,
        page_path: window.location.pathname,
        ...(link ?? {}),
      })
      if (link && (link.link_type === 'email' || link.link_type === 'phone')) {
        trackEvent('contact_click', { method: link.link_type, element_label: label, page_section: section })
      }
    }

    const onChange = (e: Event) => {
      const el = e.target
      if (!(el instanceof HTMLSelectElement) || el.closest('[data-analytics-ignore]')) return
      const label = el.getAttribute('data-analytics-label') || el.labels?.[0]?.textContent?.trim() || el.name || 'select'
      trackEvent('ui_change', {
        element_type: 'select',
        element_label: label,
        selected_value: el.selectedOptions[0]?.textContent?.trim() || el.value,
        page_section: sectionOf(el),
        page_path: window.location.pathname,
      })
    }

    // Capture phase: still recorded if a handler stops propagation or the click navigates away.
    document.addEventListener('click', onClick, true)
    document.addEventListener('change', onChange, true)
    return () => {
      document.removeEventListener('click', onClick, true)
      document.removeEventListener('change', onChange, true)
    }
  }, [])

  return null
}

// Runs before any effect, so events from the very first render are queued after `config`.
if (typeof window !== 'undefined') initAnalytics()

export default function Analytics() {
  if (!GA_ENABLED) return null
  return (
    <>
      <Script src={`https://www.googletagmanager.com/gtag/js?id=${GA_MEASUREMENT_ID}`} strategy="afterInteractive" />
      {/* useSearchParams needs a Suspense boundary so pages can stay statically rendered. */}
      <Suspense fallback={null}>
        <PageTracker />
      </Suspense>
      <InteractionTracker />
    </>
  )
}
