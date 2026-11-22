import { NextResponse } from 'next/server'
import type { NextRequest } from 'next/server'
import { getSessionFromHeader } from '@/lib/session'

const PROTECTED = [
  '/overview', '/tasks', '/effort', '/team', '/analytics',
  '/career', '/skills', '/admin', '/reports', '/projects',
]

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl

  const isProtected = PROTECTED.some(p => pathname.startsWith(p))
  if (!isProtected) return NextResponse.next()

  const cookieHeader = request.headers.get('cookie') || ''
  const session = getSessionFromHeader(cookieHeader)

  if (!session) {
    const loginUrl = new URL('/login', request.url)
    loginUrl.searchParams.set('from', pathname)
    return NextResponse.redirect(loginUrl)
  }

  const res = NextResponse.next()
  res.headers.set('x-user-id', session.userId)
  res.headers.set('x-user-role', session.role)
  return res
}

export const config = {
  matcher: [
    '/((?!api|_next/static|_next/image|favicon.ico|login|register).*)',
  ],
}
