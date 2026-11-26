import { NextResponse } from 'next/server'
import { getSession } from '@/lib/session'
import { prisma } from '@/lib/prisma'
import { sendEmail, effortApprovedEmail } from '@/lib/email'

export async function PATCH(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getSession()
  if (!session || !['manager', 'admin', 'executive'].includes(session.role)) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  }

  const { id } = await params

  const log = await prisma.effortLog.update({
    where: { id },
    data: { status: 'approved', approvedById: session.userId },
    include: {
      user: { select: { id: true, firstName: true, email: true } },
    },
  })

  await sendEmail(effortApprovedEmail(
    log.user.firstName,
    log.user.email,
    Number(log.hours),
  ))

  await prisma.auditLog.create({
    data: {
      actorId: session.userId,
      action: 'effort.approved',
      entityType: 'EffortLog',
      entityId: id,
      newValues: { status: 'approved', hours: Number(log.hours) },
    },
  })

  await prisma.notification.create({
    data: {
      userId: log.user.id,
      type: 'effort_approved',
      title: 'Effort Approved',
      message: `Your timesheet entry of ${Number(log.hours)}h has been approved.`,
      href: '/effort',
    },
  })

  // ── Auto-update task.actualHours from all approved effort logs ────────
  const taskSum = await prisma.effortLog.aggregate({
    where:  { taskId: log.taskId, status: 'approved' },
    _sum:   { hours: true },
  })
  if (taskSum._sum.hours !== null) {
    await prisma.task.update({
      where: { id: log.taskId },
      data:  { actualHours: Number(taskSum._sum.hours) },
    })
  }

  return NextResponse.json(log)
}
