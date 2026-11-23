import { NextResponse } from 'next/server'
import { getSession } from '@/lib/session'
import { prisma } from '@/lib/prisma'

// Returns active employees not already on THIS manager's team
export async function GET() {
  const session = await getSession()
  if (!session || !['manager', 'admin', 'executive'].includes(session.role)) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  }

  const users = await prisma.user.findMany({
    where: {
      isActive: true,
      role: 'employee',
      id: { not: session.userId },
      OR: [
        { managerId: null },
        { managerId: { not: session.userId } },
      ],
    },
    select: {
      id: true,
      firstName: true,
      lastName: true,
      email: true,
      role: true,
      department: { select: { name: true } },
      manager: { select: { firstName: true, lastName: true } },
    },
    orderBy: [{ firstName: 'asc' }, { lastName: 'asc' }],
  })

  return NextResponse.json(users)
}
