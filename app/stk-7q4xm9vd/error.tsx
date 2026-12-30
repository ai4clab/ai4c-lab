'use client'

import { useEffect } from 'react'

/** If a screen ever crashes, come back by itself: the server keeps the whole game, so nothing is lost. */
export default function WorkshopError() {
  useEffect(() => {
    const id = setTimeout(() => window.location.reload(), 2000)
    return () => clearTimeout(id)
  }, [])
  return (
    <div className="ws-loading">
      <p>다시 연결하는 중… / Reconnecting…</p>
      <button type="button" className="ws-link" onClick={() => window.location.reload()}>새로고침 / Reload</button>
    </div>
  )
}
