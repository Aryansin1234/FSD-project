import { NextRequest, NextResponse } from 'next/server'
import { getSession } from '@/lib/session'
import { prisma } from '@/lib/prisma'

export async function GET(request: NextRequest) {
  const session = await getSession()
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { searchParams } = new URL(request.url)
  const includeInactive = searchParams.get('all') === 'true' && ['admin', 'executive'].includes(session.role)

  const skills = await prisma.skill.findMany({
    where: includeInactive ? {} : { isActive: true },
    select: { id: true, name: true, category: true, isActive: true, slug: true },
    orderBy: [{ category: 'asc' }, { name: 'asc' }],
  })
  return NextResponse.json(skills)
}

/** Any authenticated user can create a skill; admins manage the taxonomy */
export async function POST(req: NextRequest) {
  const session = await getSession()
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { name, category } = await req.json() as { name?: string; category?: string }
  if (!name?.trim() || !category) {
    return NextResponse.json({ error: 'name and category are required' }, { status: 400 })
  }

  // Reuse an existing skill with the same name (case-insensitive) if one exists
  const existing = await prisma.skill.findFirst({
    where: { name: { equals: name.trim(), mode: 'insensitive' } },
  })
  if (existing) return NextResponse.json(existing, { status: 200 })

  const slug = name.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '')

  const skill = await prisma.skill.create({
    data: {
      name: name.trim(),
      slug: `${slug}-${Date.now()}`,
      category: category as 'technical' | 'soft' | 'domain' | 'certification' | 'tool',
      isActive: true,
    },
  })

  return NextResponse.json(skill, { status: 201 })
}
