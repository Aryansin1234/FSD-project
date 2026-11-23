import { NextResponse } from 'next/server'
import { getSession } from '@/lib/session'
import { prisma } from '@/lib/prisma'
import { sendEmail, registrationApprovedEmail } from '@/lib/email'

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getSession()
  if (!session || !['manager', 'admin', 'executive'].includes(session.role)) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  }

  const { id } = await params

  const user = await prisma.user.update({
    where: { id },
    data: { isActive: true },
  })

  await sendEmail(registrationApprovedEmail(user.firstName, user.email))

  await prisma.auditLog.create({
    data: {
      actorId: session.userId,
      action: 'user.approved',
      entityType: 'User',
      entityId: id,
      newValues: { isActive: true },
    },
  })

  await prisma.notification.create({
    data: {
      userId: id,
      type: 'task_assigned',
      title: 'Account Approved',
      message: 'Your registration has been approved. You can now log in.',
      href: '/overview',
    },
  })

  return NextResponse.json({ ok: true, userId: user.id })
}
