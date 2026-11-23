import { NextRequest, NextResponse } from 'next/server'
import { getSession } from '@/lib/session'
import { prisma } from '@/lib/prisma'

export async function GET(request: NextRequest) {
  const session = await getSession()
  if (!session || !['admin', 'manager', 'executive'].includes(session.role)) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  }

  const { searchParams } = new URL(request.url)
  const limit      = Math.min(parseInt(searchParams.get('limit')  ?? '100'), 500)
  const entityType = searchParams.get('entityType') || undefined
  const actorId    = searchParams.get('actorId')    || undefined
  const action     = searchParams.get('action')     || undefined
  const dateFrom   = searchParams.get('dateFrom')   || undefined
  const dateTo     = searchParams.get('dateTo')     || undefined

  const logs = await prisma.auditLog.findMany({
    where: {
      ...(entityType ? { entityType }                      : {}),
      ...(actorId    ? { actorId }                         : {}),
      ...(action     ? { action: { contains: action, mode: 'insensitive' } } : {}),
      ...(dateFrom || dateTo ? {
        createdAt: {
          ...(dateFrom ? { gte: new Date(dateFrom) } : {}),
          ...(dateTo   ? { lte: new Date(dateTo + 'T23:59:59Z') } : {}),
        },
      } : {}),
    },
    include: {
      actor: { select: { id: true, firstName: true, lastName: true, role: true } },
    },
    orderBy: { createdAt: 'desc' },
    take: limit,
  })

  return NextResponse.json(logs)
}
