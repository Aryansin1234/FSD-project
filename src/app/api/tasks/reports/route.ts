import { NextResponse } from 'next/server'
import { getSession } from '@/lib/session'
import { prisma } from '@/lib/prisma'

export async function GET() {
  const session = await getSession()
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const counts = await prisma.task.groupBy({
    by: ['status'],
    _count: { id: true },
  })

  const report: Record<string, number> = {
    open: 0,
    assigned: 0,
    in_progress: 0,
    review: 0,
    completed: 0,
    cancelled: 0,
  }

  for (const row of counts) {
    report[row.status] = row._count.id
  }

  const overdueTasks = await prisma.task.findMany({
    where: {
      deadline: { lt: new Date() },
      status: { notIn: ['completed', 'cancelled'] },
    },
    select: {
      id: true, title: true, deadline: true, status: true, priority: true,
      assignedTo: { select: { firstName: true, lastName: true } },
      project: { select: { name: true } },
    },
    orderBy: { deadline: 'asc' },
    take: 20,
  })

  return NextResponse.json({ counts: report, overdue: overdueTasks })
}
