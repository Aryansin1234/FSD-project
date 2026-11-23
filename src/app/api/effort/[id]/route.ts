import { NextResponse } from 'next/server'
import { getSession } from '@/lib/session'
import { prisma } from '@/lib/prisma'

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getSession()
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { id } = await params

  const log = await prisma.effortLog.findUnique({
    where: { id },
    select: { userId: true, status: true },
  })

  if (!log) return NextResponse.json({ error: 'Not found' }, { status: 404 })
  if (log.userId !== session.userId) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  if (log.status !== 'draft') {
    return NextResponse.json({ error: 'Only draft entries can be deleted' }, { status: 400 })
  }

  await prisma.effortLog.delete({ where: { id } })
  return NextResponse.json({ ok: true })
}
