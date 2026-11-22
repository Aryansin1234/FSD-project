import { NextResponse } from 'next/server'
import { getSession } from '@/lib/session'
import { prisma } from '@/lib/prisma'

export async function POST(request: Request) {
  const session = await getSession()
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { weekStart } = await request.json()

  let dateFilter = {}
  if (weekStart) {
    const start = new Date(weekStart)
    const end = new Date(weekStart)
    end.setDate(end.getDate() + 6)
    dateFilter = { gte: start, lte: end }
  }

  const result = await prisma.effortLog.updateMany({
    where: {
      userId: session.userId,
      status: 'draft',
      ...(weekStart ? { date: dateFilter } : {}),
    },
    data: { status: 'submitted' },
  })

  return NextResponse.json({ submitted: result.count })
}
