import { NextResponse } from 'next/server'
import { getSession } from '@/lib/session'
import { prisma } from '@/lib/prisma'
import { getUserCapacity, getCapacityPolicy } from '@/lib/capacity'

/**
 * GET /api/users/[id]/availability
 *
 * Returns capacity info for a user: committed hours, logged hours this week,
 * available hours, utilization %, and active task count.
 *
 * Used by the task assign dialog to show capacity before assigning.
 */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getSession()
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { id } = await params

  // Any authenticated user may query availability (managers need it in assign dialog)
  const user = await prisma.user.findUnique({
    where: { id },
    select: { id: true, firstName: true, lastName: true, isActive: true },
  })
  if (!user) return NextResponse.json({ error: 'User not found' }, { status: 404 })
  if (!user.isActive) return NextResponse.json({ error: 'User is not active' }, { status: 400 })

  const { weeklyHours } = await getCapacityPolicy()

  // Current week logged hours
  const now = new Date()
  const day = now.getDay() || 7
  const weekStart = new Date(now.getFullYear(), now.getMonth(), now.getDate() - day + 1)
  const weekEnd   = new Date(weekStart)
  weekEnd.setDate(weekEnd.getDate() + 6)

  const effortSum = await prisma.effortLog.aggregate({
    where: { userId: id, date: { gte: weekStart, lte: weekEnd } },
    _sum: { hours: true },
  })
  const loggedHoursThisWeek = Number(effortSum._sum.hours ?? 0)

  // Active tasks
  const capacity = await getUserCapacity(id)

  const activeTasks = await prisma.task.findMany({
    where: {
      assignedToId: id,
      status: { in: ['assigned', 'in_progress', 'review'] },
    },
    select: {
      id: true, title: true, status: true,
      estimatedHours: true, startDate: true, deadline: true, priority: true,
    },
    orderBy: { deadline: 'asc' },
  })

  const utilization = Math.round(
    (Math.max(loggedHoursThisWeek, capacity.committedHours) / weeklyHours) * 100
  )

  return NextResponse.json({
    userId: id,
    name: `${user.firstName} ${user.lastName}`,
    weeklyCapacity:    weeklyHours,
    committedHours:    capacity.committedHours,
    loggedHoursThisWeek,
    availableHours:    capacity.availableHours,
    utilization,
    overAllocated:     capacity.overAllocated,
    activeTasks:       capacity.activeTasks,
    activeTaskDetails: activeTasks.map(t => ({
      id:             t.id,
      title:          t.title,
      status:         t.status,
      estimatedHours: Number(t.estimatedHours ?? 0),
      startDate:      t.startDate,
      deadline:       t.deadline,
      priority:       t.priority,
    })),
  })
}
