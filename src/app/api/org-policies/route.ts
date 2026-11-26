import { NextResponse } from 'next/server'
import { getSession } from '@/lib/session'
import { prisma } from '@/lib/prisma'

/**
 * GET  /api/org-policies   — list all policies (any authenticated user)
 * PATCH /api/org-policies  — update one policy value (admin only)
 *
 * Body: { key: string; value: string }
 */

export async function GET() {
  const session = await getSession()
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  try {
    const policies = await prisma.orgPolicy.findMany({ orderBy: { key: 'asc' } })
    return NextResponse.json(policies)
  } catch {
    // Table may not exist yet during initial setup — return defaults
    return NextResponse.json([
      { key: 'weekly_capacity_hours', value: '40', label: 'Weekly Capacity (hours)' },
      { key: 'max_daily_hours',       value: '10', label: 'Max Daily Hours' },
      { key: 'effort_future_days',    value: '2',  label: 'Effort Future Entry Window (days)' },
    ])
  }
}

export async function PATCH(request: Request) {
  const session = await getSession()
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  if (!['admin', 'executive'].includes(session.role)) {
    return NextResponse.json({ error: 'Forbidden — admin only' }, { status: 403 })
  }

  try {
    const { key, value } = await request.json()
    if (!key || value === undefined) {
      return NextResponse.json({ error: 'key and value are required' }, { status: 400 })
    }

    const policy = await prisma.orgPolicy.update({
      where: { key },
      data:  { value: String(value), updatedBy: session.userId },
    })

    await prisma.auditLog.create({
      data: {
        actorId:    session.userId,
        action:     'policy.updated',
        entityType: 'OrgPolicy',
        entityId:   policy.id,
        newValues:  { key, value },
      },
    })

    return NextResponse.json(policy)
  } catch (err) {
    console.error('[org-policies PATCH]', err)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
