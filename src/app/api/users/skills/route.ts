import { NextResponse } from 'next/server'
import { getSession } from '@/lib/session'
import { prisma } from '@/lib/prisma'

export async function GET() {
  const session = await getSession()
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const userSkills = await prisma.userSkill.findMany({
    where: { userId: session.userId },
    include: {
      skill: { select: { id: true, name: true, category: true } },
      endorsements: { select: { id: true } },
    },
    orderBy: [{ skill: { category: 'asc' } }, { proficiency: 'desc' }],
  })

  return NextResponse.json(
    userSkills.map(us => ({
      id: us.id,
      skillId: us.skillId,
      skillName: us.skill.name,
      category: us.skill.category,
      proficiency: us.proficiency,
      source: us.source,
      verified: us.verified,
      endorsements: us.endorsements.length,
      lastUsed: us.lastUsedAt?.toISOString().split('T')[0] ?? null,
    }))
  )
}

export async function POST(request: Request) {
  const session = await getSession()
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const body = await request.json()
  const { skillId, proficiency } = body

  if (!skillId) {
    return NextResponse.json({ error: 'skillId is required' }, { status: 400 })
  }
  if (!proficiency || proficiency < 1 || proficiency > 5) {
    return NextResponse.json({ error: 'proficiency must be 1-5' }, { status: 400 })
  }

  await prisma.userSkill.upsert({
    where: { userId_skillId_source: { userId: session.userId, skillId, source: 'self' } },
    update: { proficiency, lastUsedAt: new Date() },
    create: { userId: session.userId, skillId, proficiency, source: 'self', lastUsedAt: new Date() },
  })

  const created = await prisma.userSkill.findUnique({
    where: { userId_skillId_source: { userId: session.userId, skillId, source: 'self' } },
    include: {
      skill: { select: { id: true, name: true, category: true } },
      endorsements: { select: { id: true } },
    },
  })

  if (!created) {
    return NextResponse.json({ error: 'Failed to create skill' }, { status: 500 })
  }

  return NextResponse.json(
    {
      id: created.id,
      skillId: created.skillId,
      skillName: created.skill.name,
      category: created.skill.category,
      proficiency: created.proficiency,
      source: created.source,
      verified: created.verified,
      endorsements: created.endorsements.length,
      lastUsed: created.lastUsedAt?.toISOString().split('T')[0] ?? null,
    },
    { status: 201 }
  )
}
