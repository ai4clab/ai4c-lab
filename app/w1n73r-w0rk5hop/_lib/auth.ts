import { createHmac, timingSafeEqual } from 'crypto'

export const ADMIN_COOKIE = 'ws_admin'
export const PLAYER_COOKIE = 'ws_player'

const pin = () => (process.env.WORKSHOP_ADMIN_PIN ?? '').trim()

/** The whole game is switched off (404) until a PIN of at least 6 characters is set. */
export const gameEnabled = () => pin().length >= 6

const sign = (value: string) => createHmac('sha256', pin()).update(value).digest('hex')

function same(a: string, b: string) {
  const x = Buffer.from(a)
  const y = Buffer.from(b)
  return x.length === y.length && timingSafeEqual(x, y)
}

export const pinMatches = (input: string) => gameEnabled() && same(sign(`pin:${input.trim()}`), sign(`pin:${pin()}`))
export const adminToken = () => sign('admin-session')
export const isAdminToken = (token: string | undefined) => gameEnabled() && !!token && same(token, adminToken())
