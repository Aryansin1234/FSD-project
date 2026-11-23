import { NextResponse } from 'next/server'
import { getSession } from '@/lib/session'
import { prisma } from '@/lib/prisma'
import { sendEmail, taskAssignedEmail } from '@/lib/email'

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getSession()
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { id } = await params

  try {
    const body = await request.json()
    const { status, assignedToId, title, description, priority, deadline, estimatedHours } = body

    const updateData: Record<string, unknown> = {}
    if (status !== undefined) updateData.status = status
    if (title !== undefined) updateData.title = title
    if (description !== undefined) updateData.description = description
    if (priority !== undefined) updateData.priority = priority
    if (deadline !== undefined) updateData.deadline = deadline ? new Date(deadline) : null
    if (estimatedHours !== undefined) updateData.estimatedHours = estimatedHours ? Number(estimatedHours) : null
    if (assignedToId !== undefined) {
      updateData.assignedToId = assignedToId || null
      if (assignedToId) updateData.status = 'assigned'
    }

    const task = await prisma.task.update({
      where: { id },
      data: updateData,
      include: {
        assignedTo: { select: { firstName: true, lastName: true, email: true } },
        project: { select: { name: true } },
      },
    })

    if (assignedToId && task.assignedTo) {
      await sendEmail(taskAssignedEmail(
        task.assignedTo.firstName,
        task.assignedTo.email,
        task.title,
      ))
    }

    return NextResponse.json(task)
  } catch (err) {
    console.error('[tasks PATCH]', err)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getSession()
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { id } = await params

  const task = await prisma.task.findUnique({ where: { id }, select: { createdById: true } })
  if (!task) return NextResponse.json({ error: 'Not found' }, { status: 404 })

  const isManager = ['manager', 'admin', 'executive'].includes(session.role)
  const isOwner   = task.createdById === session.userId

  if (!isManager && !isOwner) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  }

  await prisma.task.delete({ where: { id } })
  return NextResponse.json({ ok: true })
}
