import { NextResponse } from 'next/server'
import { getSession } from '@/lib/session'
import { prisma } from '@/lib/prisma'

export async function GET() {
  const session = await getSession()
  if (!session || !['manager', 'admin', 'executive'].includes(session.role)) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  }

  // Get all direct reports of this manager
  const reports = await prisma.user.findMany({
    where: { managerId: session.userId },
    select: { id: true },
  })
  const reportIds = reports.map(r => r.id)

  const logs = await prisma.effortLog.findMany({
    where: {
      userId: { in: reportIds },
      status: 'submitted',
    },
    include: {
      user: { select: { id: true, firstName: true, lastName: true, email: true } },
      task: { select: { title: true, project: { select: { name: true } } } },
    },
    orderBy: { date: 'desc' },
  })

  return NextResponse.json(logs)
}
