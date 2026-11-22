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
      user: { select: { firstName: true, email: true } },
    },
  })

  await sendEmail(effortApprovedEmail(
    log.user.firstName,
    log.user.email,
    Number(log.hours),
  ))

  return NextResponse.json(log)
}
