import { NextRequest, NextResponse } from 'next/server'
import { getSession } from '@/lib/session'
import { prisma } from '@/lib/prisma'

function computeHealth(p: {
  status: string; startDate: Date | null; endDate: Date | null;
  tasksTotal: number; tasksCompleted: number;
}): 'on_track' | 'at_risk' | 'delayed' {
  if (['completed', 'planning', 'archived'].includes(p.status)) return 'on_track'
  if (!p.endDate) return 'on_track'
  const now = new Date()
  if (now > p.endDate) return 'delayed'
  if (!p.startDate) return 'on_track'
  const total   = (p.endDate.getTime() - p.startDate.getTime()) / 86400000
  const elapsed = (now.getTime() - p.startDate.getTime()) / 86400000
  if (total <= 0) return 'on_track'
  const expected = elapsed / total
  const actual   = p.tasksTotal > 0 ? p.tasksCompleted / p.tasksTotal : 0
  if (actual < expected - 0.15) return 'at_risk'
  return 'on_track'
}

type Params = { params: Promise<{ id: string }> }
const ALLOWED = ['manager', 'admin', 'executive']

export async function GET(_req: NextRequest, { params }: Params) {
  const session = await getSession()
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { id } = await params
  const p = await prisma.project.findUnique({
    where: { id },
    include: {
      owner:   { select: { id: true, firstName: true, lastName: true } },
      members: { include: { user: { select: { id: true, firstName: true, lastName: true, role: true } } } },
      tasks:   { include: { assignedTo: { select: { id: true, firstName: true, lastName: true } } } },
    },
  })
  if (!p) return NextResponse.json({ error: 'Not found' }, { status: 404 })

  const tasksTotal     = p.tasks.length
  const tasksCompleted = p.tasks.filter(t => t.status === 'completed').length
  const inProgress     = p.tasks.filter(t => t.status === 'in_progress').length
  const teamSize       = p.members.length
  const health         = computeHealth({ status: p.status, startDate: p.startDate, endDate: p.endDate, tasksTotal, tasksCompleted })

  return NextResponse.json({
    id: p.id, name: p.name, description: p.description,
    status: p.status, startDate: p.startDate, endDate: p.endDate,
    createdAt: p.createdAt, updatedAt: p.updatedAt,
    owner: p.owner,
    members: p.members.map(m => ({
      userId: m.userId, firstName: m.user.firstName,
      lastName: m.user.lastName, role: m.user.role,
    })),
    tasksTotal, tasksCompleted, inProgress, teamSize, health,
    tasks: p.tasks,
  })
}

export async function PATCH(req: NextRequest, { params }: Params) {
  const session = await getSession()
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  if (!ALLOWED.includes(session.role)) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

  const { id } = await params
  const existing = await prisma.project.findUnique({ where: { id } })
  if (!existing) return NextResponse.json({ error: 'Not found' }, { status: 404 })

  let body: {
    name?: string; description?: string; status?: string;
    startDate?: string | null; endDate?: string | null; memberIds?: string[];
  }
  try { body = await req.json() }
  catch { return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 }) }

  const { name, description, status, startDate, endDate, memberIds } = body

  // Update project fields
  await prisma.project.update({
    where: { id },
    data: {
      ...(name        !== undefined && { name: name.trim() }),
      ...(description !== undefined && { description: description?.trim() || null }),
      ...(status      !== undefined && { status: status as 'planning' | 'active' | 'on_hold' | 'completed' | 'archived' }),
      ...(startDate   !== undefined && { startDate: startDate ? new Date(startDate) : null }),
      ...(endDate     !== undefined && { endDate:   endDate   ? new Date(endDate)   : null }),
    },
  })

  // Replace members if provided
  if (memberIds !== undefined) {
    await prisma.projectMember.deleteMany({ where: { projectId: id } })
    if (memberIds.length > 0) {
      await prisma.projectMember.createMany({
        data: memberIds.map((userId: string) => ({ projectId: id, userId })),
        skipDuplicates: true,
      })
    }
  }

  const updated = await prisma.project.findUnique({
    where: { id },
    include: {
      owner:   { select: { id: true, firstName: true, lastName: true } },
      members: { include: { user: { select: { id: true, firstName: true, lastName: true, role: true } } } },
      tasks:   { select: { id: true, status: true, assignedToId: true } },
    },
  })

  const tasksTotal     = updated!.tasks.length
  const tasksCompleted = updated!.tasks.filter(t => t.status === 'completed').length
  const inProgress     = updated!.tasks.filter(t => t.status === 'in_progress').length
  const teamSize       = updated!.members.length
  const health         = computeHealth({ status: updated!.status, startDate: updated!.startDate, endDate: updated!.endDate, tasksTotal, tasksCompleted })

  return NextResponse.json({
    id: updated!.id, name: updated!.name, description: updated!.description,
    status: updated!.status, startDate: updated!.startDate, endDate: updated!.endDate,
    createdAt: updated!.createdAt, owner: updated!.owner,
    members: updated!.members.map(m => ({
      userId: m.userId, firstName: m.user.firstName,
      lastName: m.user.lastName, role: m.user.role,
    })),
    tasksTotal, tasksCompleted, inProgress, teamSize, health,
  })
}

export async function DELETE(_req: NextRequest, { params }: Params) {
  const session = await getSession()
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  if (!ALLOWED.includes(session.role)) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

  const { id } = await params
  const existing = await prisma.project.findUnique({ where: { id }, select: { id: true } })
  if (!existing) return NextResponse.json({ error: 'Not found' }, { status: 404 })

  await prisma.project.delete({ where: { id } })
  return NextResponse.json({ ok: true })
}
