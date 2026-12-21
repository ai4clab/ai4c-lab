'use client'

import { useEffect } from 'react'
import { trackEvent } from '@/lib/analytics'

// Records which addresses lead to the 404 page (broken links, mistyped URLs).
export default function NotFoundTracker() {
  useEffect(() => {
    trackEvent('page_not_found', {
      page_path: window.location.pathname + window.location.search,
      page_referrer: document.referrer,
    })
  }, [])
  return null
}
