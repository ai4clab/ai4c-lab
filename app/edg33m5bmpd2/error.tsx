'use client'

import { useEffect } from 'react'

/** If a screen ever crashes, come back by itself: the server keeps the whole game, so nothing is lost. */
export default function HiddenWordError() {
  useEffect(() => {
    const id = setTimeout(() => window.location.reload(), 2000)
    return () => clearTimeout(id)
  }, [])
  return <p className="hw-loading">다시 연결하는 중… / Reconnecting…</p>
}
