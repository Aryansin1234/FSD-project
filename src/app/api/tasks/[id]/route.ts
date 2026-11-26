import { NextResponse } from 'next/server'
import { getSession } from '@/lib/session'
import { prisma } from '@/lib/prisma'
import { sendEmail, taskAssignedEmail } from '@/lib/email'
import { checkAssignmentCapacity } from '@/lib/capacity'

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getSession()
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { id } = await params

  try {
    const body = await request.json()
    const { status, assignedToId, title, description, priority, startDate, deadline, estimatedHours } = body

    // ── RBAC: only manager+ may change assignment ─────────────────────────
    if (assignedToId !== undefined) {
      const isManager = ['manager', 'admin', 'executive'].includes(session.role)
      if (!isManager) {
        return NextResponse.json({ error: 'Only managers can assign tasks' }, { status: 403 })
      }
    }

    // Fetch the existing task to track old values
    const existing = await prisma.task.findUnique({
      where: { id },
      select: { assignedToId: true, status: true, title: true, estimatedHours: true, assignedTo: { select: { id: true } } },
    })
    if (!existing) return NextResponse.json({ error: 'Task not found' }, { status: 404 })

    const updateData: Record<string, unknown> = {}
    if (status         !== undefined) updateData.status         = status
    if (title          !== undefined) updateData.title          = title
    if (description    !== undefined) updateData.description    = description
    if (priority       !== undefined) updateData.priority       = priority
    if (deadline       !== undefined) updateData.deadline       = deadline       ? new Date(deadline)   : null
    if (startDate      !== undefined) updateData.startDate      = startDate      ? new Date(startDate)  : null
    if (estimatedHours !== undefined) updateData.estimatedHours = estimatedHours ? Number(estimatedHours) : null

    // ── Capacity check + assignment tracking ──────────────────────────────
    let capacityWarning: string | null = null
    const isNewAssignment = assignedToId !== undefined && assignedToId !== existing.assignedToId

    if (isNewAssignment && assignedToId) {
      const hrs      = estimatedHours !== undefined ? Number(estimatedHours) : Number(existing.estimatedHours ?? 0)
      const capacity = await checkAssignmentCapacity(assignedToId, hrs, id)
      if (capacity.wouldExceed) capacityWarning = capacity.warning

      updateData.assignedToId = assignedToId
      updateData.status       = 'assigned'
    } else if (assignedToId !== undefined) {
      updateData.assignedToId = assignedToId || null
      if (assignedToId) updateData.status = 'assigned'
    }

    const task = await prisma.task.update({
      where: { id },
      data:  updateData,
      include: {
        assignedTo: { select: { id: true, firstName: true, lastName: true, email: true } },
        project:    { select: { name: true } },
        requiredSkills: { include: { skill: { select: { id: true, name: true } } } },
      },
    })

    // ── Post-update side effects ──────────────────────────────────────────

    // 1. New assignment: record history + audit + notification + email
    if (isNewAssignment && assignedToId && task.assignedTo) {
      // Close previous assignment record if any
      if (existing.assignedToId) {
        await prisma.taskAssignment.updateMany({
          where: { taskId: id, unassignedAt: null },
          data:  { unassignedAt: new Date() },
        })
      }

      // New assignment history entry
      await prisma.taskAssignment.create({
        data: { taskId: id, assignedToId, assignedById: session.userId },
      })

      // Audit log
      await prisma.auditLog.create({
        data: {
          actorId:    session.userId,
          action:     'task.assigned',
          entityType: 'Task',
          entityId:   id,
          oldValues:  { assignedToId: existing.assignedToId },
          newValues:  { assignedToId, title: task.title },
        },
      })

      // In-app notification for new assignee
      await prisma.notification.create({
        data: {
          userId:  assignedToId,
          type:    'task_assigned',
          title:   'New Task Assigned',
          message: `You have been assigned "${task.title}".`,
          href:    '/tasks',
        },
      })

      await sendEmail(taskAssignedEmail(
        task.assignedTo.firstName,
        task.assignedTo.email,
        task.title,
      ))
    }

    // 2. Status change: audit log
    if (status !== undefined && status !== existing.status) {
      await prisma.auditLog.create({
        data: {
          actorId:    session.userId,
          action:     'task.status_changed',
          entityType: 'Task',
          entityId:   id,
          oldValues:  { status: existing.status },
          newValues:  { status },
        },
      })

      // 3. On completion: close open assignment + suggest skills to assignee
      if (status === 'completed' && task.assignedTo) {
        // Close open assignment record
        await prisma.taskAssignment.updateMany({
          where: { taskId: id, unassignedAt: null },
          data:  { unassignedAt: new Date() },
        })

        // Auto-update actualHours from all effort logs for this task
        const effortSum = await prisma.effortLog.aggregate({
          where:  { taskId: id },
          _sum:   { hours: true },
        })
        if (effortSum._sum.hours !== null) {
          await prisma.task.update({
            where: { id },
            data:  { actualHours: Number(effortSum._sum.hours) },
          })
        }

        // Skill suggestion: required skills not yet in assignee's profile
        if (task.requiredSkills.length > 0) {
          const assigneeSkills = await prisma.userSkill.findMany({
            where: { userId: task.assignedTo.id },
            select: { skillId: true },
          })
          const knownSkillIds = new Set(assigneeSkills.map(s => s.skillId))

          const newSkills = task.requiredSkills.filter(rs => !knownSkillIds.has(rs.skill.id))
          for (const rs of newSkills) {
            // Avoid duplicate suggestion notifications for the same skill
            const existing = await prisma.notification.findFirst({
              where: {
                userId: task.assignedTo.id,
                type:   'skill_suggestion',
                message: { contains: rs.skill.name },
                read:   false,
              },
            })
            if (!existing) {
              await prisma.notification.create({
                data: {
                  userId:  task.assignedTo.id,
                  type:    'skill_suggestion',
                  title:   'New Skill Suggested',
                  message: `You completed a task requiring "${rs.skill.name}". Add it to your skill profile?`,
                  href:    '/skills',
                },
              })
            }
          }
        }
      }
    }

    return NextResponse.json({ ...task, capacityWarning })
  } catch (err) {
    console.error('[tasks PATCH]', err)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getSession()
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { id } = await params

  const task = await prisma.task.findUnique({ where: { id }, select: { createdById: true } })
  if (!task) return NextResponse.json({ error: 'Not found' }, { status: 404 })

  const isManager = ['manager', 'admin', 'executive'].includes(session.role)
  const isOwner   = task.createdById === session.userId

  if (!isManager && !isOwner) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  }

  await prisma.task.delete({ where: { id } })
  return NextResponse.json({ ok: true })
}
