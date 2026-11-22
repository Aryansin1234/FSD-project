import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'

export async function GET() {
  const managers = await prisma.user.findMany({
    where: {
      role: { in: ['manager', 'admin', 'executive'] },
      isActive: true,
    },
    select: {
      id: true,
      firstName: true,
      lastName: true,
      email: true,
      role: true,
      department: { select: { name: true } },
    },
    orderBy: { firstName: 'asc' },
  })
  return NextResponse.json(managers)
}
