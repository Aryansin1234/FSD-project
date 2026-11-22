import { createHmac, timingSafeEqual } from 'crypto'
import { cookies } from 'next/headers'

const COOKIE_NAME = 'sf_session'
const SECRET = process.env.SESSION_SECRET || 'fallback_dev_secret_change_in_prod'
const MAX_AGE = 60 * 60 * 24 * 7 // 7 days in seconds

function sign(payload: string): string {
  const mac = createHmac('sha256', SECRET).update(payload).digest('hex')
  return `${Buffer.from(payload).toString('base64')}.${mac}`
}

function verify(token: string): string | null {
  const dot = token.lastIndexOf('.')
  if (dot === -1) return null
  const payload = token.slice(0, dot)
  const mac = token.slice(dot + 1)
  const expected = createHmac('sha256', SECRET).update(Buffer.from(payload, 'base64').toString()).digest('hex')
  try {
    if (!timingSafeEqual(Buffer.from(mac, 'hex'), Buffer.from(expected, 'hex'))) return null
  } catch {
    return null
  }
  return Buffer.from(payload, 'base64').toString()
}

export interface SessionPayload {
  userId: string
  role: string
  exp: number
}

export async function createSession(userId: string, role: string): Promise<void> {
  const payload: SessionPayload = {
    userId,
    role,
    exp: Math.floor(Date.now() / 1000) + MAX_AGE,
  }
  const token = sign(JSON.stringify(payload))
  const store = await cookies()
  store.set(COOKIE_NAME, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    maxAge: MAX_AGE,
    path: '/',
  })
}

export async function getSession(): Promise<SessionPayload | null> {
  const store = await cookies()
  const token = store.get(COOKIE_NAME)?.value
  if (!token) return null
  const raw = verify(token)
  if (!raw) return null
  try {
    const payload = JSON.parse(raw) as SessionPayload
    if (payload.exp < Math.floor(Date.now() / 1000)) return null
    return payload
  } catch {
    return null
  }
}

export function getSessionFromHeader(cookieHeader: string): SessionPayload | null {
  const match = cookieHeader.match(new RegExp(`(?:^|;\\s*)${COOKIE_NAME}=([^;]+)`))
  if (!match) return null
  const raw = verify(decodeURIComponent(match[1]))
  if (!raw) return null
  try {
    const payload = JSON.parse(raw) as SessionPayload
    if (payload.exp < Math.floor(Date.now() / 1000)) return null
    return payload
  } catch {
    return null
  }
}

export async function destroySession(): Promise<void> {
  const store = await cookies()
  store.delete(COOKIE_NAME)
}
