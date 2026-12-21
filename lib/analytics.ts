// Google Analytics 4 (gtag.js) helpers.
// Analytics is off unless NEXT_PUBLIC_GA_MEASUREMENT_ID (e.g. "G-XXXXXXXXXX") is set,
// so local development and preview builds without the variable send nothing.

export const GA_MEASUREMENT_ID = process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID ?? ''
export const GA_ENABLED = /^G-[A-Z0-9]+$/i.test(GA_MEASUREMENT_ID)
// Shows events in GA4 Admin > DebugView while testing.
const GA_DEBUG = process.env.NEXT_PUBLIC_GA_DEBUG === 'true'

type GtagParams = Record<string, string | number | boolean | undefined>

declare global {
  interface Window {
    dataLayer?: unknown[]
    gtag?: (...args: unknown[]) => void
  }
}

let initialized = false

/**
 * Sets up the gtag command queue. Commands pushed before gtag.js finishes loading are
 * queued in `dataLayer` and replayed in order, so events from the first render are not lost.
 */
export function initAnalytics() {
  if (initialized || !GA_ENABLED || typeof window === 'undefined') return
  initialized = true
  window.dataLayer = window.dataLayer || []
  window.gtag = function gtag() {
    // gtag.js expects the `arguments` object itself, not an array.
    // eslint-disable-next-line prefer-rest-params
    window.dataLayer!.push(arguments)
  }
  window.gtag('js', new Date())
  window.gtag('config', GA_MEASUREMENT_ID, {
    // Page views are sent by components/Analytics.tsx on every client-side route change.
    send_page_view: false,
    ...(GA_DEBUG ? { debug_mode: true } : {}),
  })
}

const EMAIL_RE = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi

/** Google's terms forbid sending personal data such as email addresses: mask them, and keep values short. */
export function sanitize(value: string, max = 100): string {
  const clean = value.replace(EMAIL_RE, '[email]').replace(/\s+/g, ' ').trim()
  return clean.length > max ? `${clean.slice(0, max - 1)}…` : clean
}

export function trackEvent(name: string, params: GtagParams = {}) {
  if (!GA_ENABLED || typeof window === 'undefined') return
  initAnalytics()
  const cleaned: GtagParams = {}
  for (const [k, v] of Object.entries(params)) {
    if (v === undefined || v === '') continue
    // URLs may be long; labels and other text are cut at 100 characters (GA4's limit).
    cleaned[k] = typeof v === 'string' ? sanitize(v, /^page_|_url$/.test(k) ? 500 : 100) : v
  }
  window.gtag?.('event', name, cleaned)
}
