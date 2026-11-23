import { NextRequest, NextResponse } from 'next/server'
import { getSession } from '@/lib/session'
import { prisma } from '@/lib/prisma'

type Params = { params: Promise<{ id: string }> }

/** Admin: edit any user's role / manager / department / active status */
export async function PATCH(req: NextRequest, { params }: Params) {
  const session = await getSession()
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  if (!['admin', 'executive'].includes(session.role)) {
    return NextResponse.json({ error: 'Forbidden — admin only' }, { status: 403 })
  }

  const { id } = await params

  const existing = await prisma.user.findUnique({ where: { id }, select: { id: true } })
  if (!existing) return NextResponse.json({ error: 'Not found' }, { status: 404 })

  const body = await req.json() as {
    firstName?: string; lastName?: string; role?: string;
    managerId?: string | null; departmentId?: string | null; isActive?: boolean;
  }

  const data: Record<string, unknown> = {}
  if (body.firstName   !== undefined) data.firstName   = body.firstName.trim()
  if (body.lastName    !== undefined) data.lastName    = body.lastName.trim()
  if (body.role        !== undefined) data.role        = body.role
  if (body.managerId   !== undefined) data.managerId   = body.managerId || null
  if (body.departmentId!== undefined) data.departmentId= body.departmentId || null
  if (body.isActive    !== undefined) data.isActive    = body.isActive

  const user = await prisma.user.update({
    where: { id },
    data,
    select: {
      id: true, firstName: true, lastName: true, email: true,
      role: true, isActive: true,
      department: { select: { name: true } },
      manager:    { select: { firstName: true, lastName: true } },
    },
  })

  await prisma.auditLog.create({
    data: {
      actorId:    session.userId,
      action:     'user.edited',
      entityType: 'User',
      entityId:   id,
      newValues:  data as object,
    },
  })

  return NextResponse.json(user)
}
