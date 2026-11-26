import { NextResponse } from 'next/server'
import { getSession } from '@/lib/session'
import { prisma } from '@/lib/prisma'
import { sendEmail, taskAssignedEmail } from '@/lib/email'
import { checkAssignmentCapacity } from '@/lib/capacity'

export async function GET(request: Request) {
  const session = await getSession()
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { searchParams } = new URL(request.url)
  const status    = searchParams.get('status')
  const assignedTo = searchParams.get('assignedTo')
  const projectId  = searchParams.get('projectId')
  const createdBy  = searchParams.get('createdBy')

  const tasks = await prisma.task.findMany({
    where: {
      ...(status     ? { status: status as never }       : {}),
      ...(assignedTo ? { assignedToId: assignedTo }      : {}),
      ...(createdBy  ? { createdById:  createdBy  }      : {}),
      ...(projectId  ? { projectId }                     : {}),
    },
    include: {
      project: { select: { id: true, name: true } },
      assignedTo: { select: { id: true, firstName: true, lastName: true } },
      createdBy: { select: { id: true, firstName: true, lastName: true } },
      requiredSkills: { include: { skill: { select: { id: true, name: true } } } },
      effortLogs: { select: { hours: true } },
    },
    orderBy: [{ deadline: 'asc' }, { createdAt: 'desc' }],
  })

  return NextResponse.json(tasks)
}

export async function POST(request: Request) {
  const session = await getSession()
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  try {
    const body = await request.json()
    const { title, description, projectId, priority, estimatedHours, startDate, deadline, assignedToId, requiredSkills, tags } = body

    if (!title || !projectId) {
      return NextResponse.json({ error: 'Title and project are required' }, { status: 400 })
    }

    // ── Capacity check when assigning on creation ─────────────────────────
    let capacityWarning: string | null = null
    if (assignedToId) {
      const capacity = await checkAssignmentCapacity(assignedToId, estimatedHours ? Number(estimatedHours) : null)
      if (capacity.wouldExceed) {
        capacityWarning = capacity.warning
      }
    }

    const task = await prisma.task.create({
      data: {
        title,
        description,
        projectId,
        priority: priority || 'medium',
        estimatedHours: estimatedHours ? Number(estimatedHours) : null,
        startDate:      startDate      ? new Date(startDate)    : null,
        deadline:       deadline       ? new Date(deadline)     : null,
        createdById: session.userId,
        assignedToId: assignedToId || null,
        status: assignedToId ? 'assigned' : 'open',
        tags: tags || [],
        requiredSkills: requiredSkills?.length
          ? {
              create: requiredSkills.map((s: { skillId: string; minProficiency?: number; importance?: string }) => ({
                skillId: s.skillId,
                minProficiency: s.minProficiency || 1,
                importance: s.importance || 'must_have',
              })),
            }
          : undefined,
      },
      include: {
        project: { select: { name: true } },
        assignedTo: { select: { id: true, firstName: true, lastName: true, email: true } },
        requiredSkills: { include: { skill: true } },
      },
    })

    // ── On assignment: history + audit log + notification ─────────────────
    if (assignedToId && task.assignedTo) {
      // Record assignment history
      await prisma.taskAssignment.create({
        data: {
          taskId:      task.id,
          assignedToId,
          assignedById: session.userId,
        },
      })

      // Audit log
      await prisma.auditLog.create({
        data: {
          actorId:    session.userId,
          action:     'task.assigned',
          entityType: 'Task',
          entityId:   task.id,
          newValues:  { assignedToId, title: task.title, estimatedHours: estimatedHours ?? null },
        },
      })

      // In-app notification
      await prisma.notification.create({
        data: {
          userId:  assignedToId,
          type:    'task_assigned',
          title:   'New Task Assigned',
          message: `You have been assigned "${task.title}".`,
          href:    '/tasks',
        },
      })

      // Email
      await sendEmail(taskAssignedEmail(
        task.assignedTo.firstName,
        task.assignedTo.email,
        title,
      ))
    }

    return NextResponse.json({ ...task, capacityWarning }, { status: 201 })
  } catch (err) {
    console.error('[tasks POST]', err)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
