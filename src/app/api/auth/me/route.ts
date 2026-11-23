import { NextResponse } from 'next/server'
import { getSession } from '@/lib/session'
import { prisma } from '@/lib/prisma'

export async function GET() {
  const session = await getSession()
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const user = await prisma.user.findUnique({
    where: { id: session.userId },
    select: {
      id: true,
      firstName: true,
      lastName: true,
      email: true,
      role: true,
      avatarUrl: true,
      departmentId: true,
      managerId: true,
      bio: true,
      location: true,
      department: { select: { name: true } },
      manager: { select: { id: true, firstName: true, lastName: true } },
      isActive: true,
      skills: {
        include: {
          skill: { select: { id: true, name: true, category: true } },
          endorsements: { select: { id: true } },
        },
        orderBy: [{ skill: { category: 'asc' } }, { proficiency: 'desc' }],
      },
      burnoutSnapshots: {
        orderBy: { weekStart: 'desc' },
        take: 1,
        select: { riskScore: true, riskBand: true, weekStart: true },
      },
    },
  })

  if (!user || !user.isActive) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const { skills, burnoutSnapshots, isActive, ...rest } = user

  return NextResponse.json({
    ...rest,
    skills: skills.map(us => ({
      id: us.id,
      skillId: us.skillId,
      skillName: us.skill.name,
      category: us.skill.category,
      proficiency: us.proficiency,
      source: us.source,
      verified: us.verified,
      endorsements: us.endorsements.length,
      lastUsed: us.lastUsedAt?.toISOString().split('T')[0] ?? null,
    })),
    burnoutSnapshot: burnoutSnapshots[0] ?? null,
  })
}
