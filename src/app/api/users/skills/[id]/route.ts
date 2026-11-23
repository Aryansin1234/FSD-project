import { NextResponse } from 'next/server'
import { getSession } from '@/lib/session'
import { prisma } from '@/lib/prisma'

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getSession()
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const { id } = await params

  const existing = await prisma.userSkill.findUnique({ where: { id }, select: { userId: true } })
  if (!existing || existing.userId !== session.userId) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  }

  const { proficiency } = await request.json()
  if (!proficiency || proficiency < 1 || proficiency > 5) {
    return NextResponse.json({ error: 'proficiency must be 1-5' }, { status: 400 })
  }

  const updated = await prisma.userSkill.update({
    where: { id },
    data: { proficiency, lastUsedAt: new Date() },
  })

  return NextResponse.json(updated)
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getSession()
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const { id } = await params

  const existing = await prisma.userSkill.findUnique({ where: { id }, select: { userId: true } })
  if (!existing || existing.userId !== session.userId) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  }

  await prisma.userSkill.delete({ where: { id } })

  return NextResponse.json({ ok: true })
}
