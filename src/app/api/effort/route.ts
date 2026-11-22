import { NextResponse } from 'next/server'
import { getSession } from '@/lib/session'
import { prisma } from '@/lib/prisma'

function isoToDate(s: string) {
  return new Date(s)
}

export async function GET(request: Request) {
  const session = await getSession()
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { searchParams } = new URL(request.url)
  const userId = searchParams.get('userId') || session.userId
  const weekStart = searchParams.get('weekStart')

  let dateFilter = {}
  if (weekStart) {
    const start = new Date(weekStart)
    const end = new Date(weekStart)
    end.setDate(end.getDate() + 6)
    dateFilter = { gte: start, lte: end }
  }

  const logs = await prisma.effortLog.findMany({
    where: {
      userId,
      ...(weekStart ? { date: dateFilter } : {}),
    },
    include: {
      task: {
        select: {
          id: true, title: true,
          project: { select: { name: true } },
        },
      },
      approvedBy: { select: { firstName: true, lastName: true } },
    },
    orderBy: { date: 'desc' },
  })

  return NextResponse.json(logs)
}

export async function POST(request: Request) {
  const session = await getSession()
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  try {
    const { taskId, date, hours, notes } = await request.json()

    if (!taskId || !date || hours === undefined) {
      return NextResponse.json({ error: 'taskId, date, and hours are required' }, { status: 400 })
    }

    const logDate = isoToDate(date)
    const today = new Date()
    today.setHours(23, 59, 59, 999)
    const maxDate = new Date(today)
    maxDate.setDate(maxDate.getDate() + 2)

    if (logDate > maxDate) {
      return NextResponse.json({ error: 'Cannot log effort more than 2 days in the future' }, { status: 400 })
    }

    const log = await prisma.effortLog.upsert({
      where: {
        userId_taskId_date: {
          userId: session.userId,
          taskId,
          date: logDate,
        },
      },
      update: { hours: Number(hours), notes },
      create: {
        userId: session.userId,
        taskId,
        date: logDate,
        hours: Number(hours),
        notes,
        status: 'draft',
      },
      include: {
        task: { select: { title: true, project: { select: { name: true } } } },
      },
    })

    return NextResponse.json(log, { status: 201 })
  } catch (err) {
    console.error('[effort POST]', err)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
