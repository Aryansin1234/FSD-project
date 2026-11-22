import { NextResponse } from 'next/server'
import { getSession } from '@/lib/session'
import { prisma } from '@/lib/prisma'

export async function GET(request: Request) {
  const session = await getSession()
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { searchParams } = new URL(request.url)
  const search = searchParams.get('search') || ''
  const managerId = searchParams.get('managerId') || undefined

  const users = await prisma.user.findMany({
    where: {
      isActive: true,
      ...(managerId ? { managerId } : {}),
      ...(search ? {
        OR: [
          { firstName: { contains: search, mode: 'insensitive' } },
          { lastName: { contains: search, mode: 'insensitive' } },
          { email: { contains: search, mode: 'insensitive' } },
        ],
      } : {}),
    },
    select: {
      id: true,
      firstName: true,
      lastName: true,
      email: true,
      role: true,
      isActive: true,
      department: { select: { name: true } },
      manager: { select: { firstName: true, lastName: true } },
      skills: {
        include: { skill: { select: { name: true } } },
        take: 5,
      },
      tasksAssigned: {
        where: { status: { notIn: ['completed', 'cancelled'] } },
        select: { id: true },
      },
      burnoutSnapshots: {
        orderBy: { weekStart: 'desc' },
        take: 1,
        select: { riskBand: true, riskScore: true },
      },
    },
    orderBy: [{ role: 'asc' }, { firstName: 'asc' }],
  })

  return NextResponse.json(users)
}
