import { NextRequest, NextResponse } from 'next/server'
import { getSession } from '@/lib/session'
import { prisma } from '@/lib/prisma'

function computeHealth(project: {
  status: string; startDate: Date | null; endDate: Date | null;
  tasksTotal: number; tasksCompleted: number;
  memberOverAllocated?: boolean;
}): 'on_track' | 'at_risk' | 'delayed' {
  if (['completed', 'planning', 'archived'].includes(project.status)) return 'on_track'
  if (!project.endDate) return 'on_track'
  const now = new Date()
  if (now > project.endDate) return 'delayed'
  if (!project.startDate) return 'on_track'
  const totalDays   = (project.endDate.getTime() - project.startDate.getTime()) / 86400000
  const elapsedDays = (now.getTime() - project.startDate.getTime()) / 86400000
  if (totalDays <= 0) return 'on_track'
  const expected = elapsedDays / totalDays
  const actual   = project.tasksTotal > 0 ? project.tasksCompleted / project.tasksTotal : 0
  if (actual < expected - 0.15) return 'at_risk'
  // Over-allocated team members signal pipeline risk even if progress looks fine today
  if (project.memberOverAllocated) return 'at_risk'
  return 'on_track'
}

function enrichProject(
  p: Awaited<ReturnType<typeof fetchRaw>>[number],
  committedByUser: Record<string, number> = {},
  weeklyCapacity = 40
) {
  const tasksTotal     = p.tasks.length
  const tasksCompleted = p.tasks.filter(t => t.status === 'completed').length
  const inProgress     = p.tasks.filter(t => t.status === 'in_progress').length
  const teamSize       = p.members.length

  // Check if any project member is over-allocated across all their active tasks
  const memberOverAllocated = p.members.some(m => (committedByUser[m.userId] ?? 0) >= weeklyCapacity)

  const health = computeHealth({
    status: p.status, startDate: p.startDate, endDate: p.endDate,
    tasksTotal, tasksCompleted, memberOverAllocated,
  })
  return {
    id: p.id, name: p.name, description: p.description,
    status: p.status, startDate: p.startDate, endDate: p.endDate,
    createdAt: p.createdAt, owner: p.owner,
    members: p.members.map(m => ({
      userId: m.userId,
      firstName: m.user.firstName,
      lastName:  m.user.lastName,
      role:      m.user.role,
    })),
    tasksTotal, tasksCompleted, inProgress, teamSize, health, memberOverAllocated,
  }
}

async function fetchRaw() {
  return prisma.project.findMany({
    orderBy: { createdAt: 'desc' },
    include: {
      tasks:   { select: { id: true, status: true, assignedToId: true } },
      owner:   { select: { id: true, firstName: true, lastName: true } },
      members: { include: { user: { select: { id: true, firstName: true, lastName: true, role: true } } } },
    },
  })
}

export async function GET() {
  const session = await getSession()
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const raw = await fetchRaw()

  // Batch-load committed hours per member across all active tasks
  const allMemberIds = [...new Set(raw.flatMap(p => p.members.map(m => m.userId)))]
  const activeTasks = allMemberIds.length > 0
    ? await prisma.task.findMany({
        where: {
          assignedToId: { in: allMemberIds },
          status: { in: ['assigned', 'in_progress', 'review'] },
        },
        select: { assignedToId: true, estimatedHours: true },
      })
    : []

  const committedByUser: Record<string, number> = {}
  for (const t of activeTasks) {
    if (t.assignedToId) {
      committedByUser[t.assignedToId] = (committedByUser[t.assignedToId] ?? 0) + Number(t.estimatedHours ?? 0)
    }
  }

  return NextResponse.json(raw.map(p => enrichProject(p, committedByUser)))
}

const ALLOWED_ROLES = ['manager', 'admin', 'executive']

export async function POST(req: NextRequest) {
  const session = await getSession()
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  if (!ALLOWED_ROLES.includes(session.role)) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  }

  let body: {
    name?: string; description?: string; status?: string;
    startDate?: string; endDate?: string; memberIds?: string[];
  }
  try { body = await req.json() }
  catch { return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 }) }

  const { name, description, status, startDate, endDate, memberIds = [] } = body
  if (!name?.trim()) return NextResponse.json({ error: 'name is required' }, { status: 400 })

  const project = await prisma.project.create({
    data: {
      name: name.trim(),
      description: description?.trim() || null,
      status: (status as 'planning' | 'active' | 'on_hold' | 'completed' | 'archived') ?? 'planning',
      ownerId:   session.userId,
      startDate: startDate ? new Date(startDate) : null,
      endDate:   endDate   ? new Date(endDate)   : null,
      members: {
        create: memberIds.map((userId: string) => ({ userId })),
      },
    },
    include: {
      owner:   { select: { id: true, firstName: true, lastName: true } },
      members: { include: { user: { select: { id: true, firstName: true, lastName: true, role: true } } } },
      tasks:   { select: { id: true, status: true, assignedToId: true } },
    },
  })

  return NextResponse.json(enrichProject(project), { status: 201 })
}
