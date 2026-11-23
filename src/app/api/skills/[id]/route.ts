import { NextRequest, NextResponse } from 'next/server'
import { getSession } from '@/lib/session'
import { prisma } from '@/lib/prisma'

type Params = { params: Promise<{ id: string }> }

/** Admin: edit a skill's name / category / active status */
export async function PATCH(req: NextRequest, { params }: Params) {
  const session = await getSession()
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  if (!['admin', 'executive'].includes(session.role)) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  }

  const { id } = await params
  const existing = await prisma.skill.findUnique({ where: { id }, select: { id: true } })
  if (!existing) return NextResponse.json({ error: 'Not found' }, { status: 404 })

  const body = await req.json() as { name?: string; category?: string; isActive?: boolean }
  const data: Record<string, unknown> = {}
  if (body.name     !== undefined) data.name     = body.name.trim()
  if (body.category !== undefined) data.category = body.category
  if (body.isActive !== undefined) data.isActive = body.isActive

  const skill = await prisma.skill.update({ where: { id }, data })
  return NextResponse.json(skill)
}

/** Admin: hard-delete a skill (only if no user/task relations) */
export async function DELETE(_req: NextRequest, { params }: Params) {
  const session = await getSession()
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  if (!['admin', 'executive'].includes(session.role)) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  }

  const { id } = await params

  const inUse = await prisma.userSkill.count({ where: { skillId: id } })
  if (inUse > 0) {
    return NextResponse.json(
      { error: `Cannot delete — skill is used by ${inUse} user profile(s). Deactivate it instead.` },
      { status: 409 }
    )
  }

  await prisma.skill.delete({ where: { id } })
  return NextResponse.json({ ok: true })
}
