/**
 * Capacity helpers — shared across task assignment and analytics routes.
 *
 * "Committed hours" = sum of estimatedHours on active (assigned / in_progress / review)
 * tasks for a user, NOT logged hours. This is the future-looking number that
 * determines whether a new task can be accepted without over-allocating.
 */

import { prisma } from '@/lib/prisma'

// ── Policy helpers ───────────────────────────────────────────────────────────

export async function getOrgPolicy(key: string, fallback: number): Promise<number> {
  try {
    const p = await prisma.orgPolicy.findUnique({ where: { key } })
    return p ? Number(p.value) : fallback
  } catch {
    return fallback
  }
}

export async function getCapacityPolicy(): Promise<{ weeklyHours: number; maxDailyHours: number; effortFutureDays: number }> {
  try {
    const policies = await prisma.orgPolicy.findMany({
      where: { key: { in: ['weekly_capacity_hours', 'max_daily_hours', 'effort_future_days'] } },
    })
    const weekly  = policies.find(p => p.key === 'weekly_capacity_hours')
    const daily   = policies.find(p => p.key === 'max_daily_hours')
    const future  = policies.find(p => p.key === 'effort_future_days')
    return {
      weeklyHours:     weekly  ? Number(weekly.value)  : 40,
      maxDailyHours:   daily   ? Number(daily.value)   : 10,
      effortFutureDays: future ? Number(future.value)  : 2,
    }
  } catch {
    return { weeklyHours: 40, maxDailyHours: 10, effortFutureDays: 2 }
  }
}

// ── Capacity check ───────────────────────────────────────────────────────────

export interface CapacityResult {
  committedHours: number;
  weeklyCapacity: number;
  availableHours: number;
  overAllocated: boolean;
  activeTasks: number;
  warning: string | null;
}

/**
 * Returns how many hours the user already has committed and how many remain.
 * @param excludeTaskId – omit a task from the committed-hours sum (used when re-assigning the same task).
 */
export async function getUserCapacity(
  userId: string,
  excludeTaskId?: string
): Promise<CapacityResult> {
  const { weeklyHours } = await getCapacityPolicy()

  const activeTasks = await prisma.task.findMany({
    where: {
      assignedToId: userId,
      status: { in: ['assigned', 'in_progress', 'review'] },
      ...(excludeTaskId ? { id: { not: excludeTaskId } } : {}),
    },
    select: { estimatedHours: true },
  })

  const committedHours = activeTasks.reduce((sum, t) => sum + Number(t.estimatedHours ?? 0), 0)
  const availableHours = Math.max(0, weeklyHours - committedHours)
  const overAllocated  = committedHours >= weeklyHours

  return {
    committedHours,
    weeklyCapacity: weeklyHours,
    availableHours,
    overAllocated,
    activeTasks: activeTasks.length,
    warning: overAllocated
      ? `Employee already has ${committedHours}h committed against a ${weeklyHours}h weekly capacity.`
      : null,
  }
}

/**
 * Run a capacity check for assigning a task with given estimatedHours.
 * Returns the capacity result + whether the assignment exceeds capacity.
 */
export async function checkAssignmentCapacity(
  userId: string,
  estimatedHours: number | null,
  excludeTaskId?: string
): Promise<CapacityResult & { wouldExceed: boolean }> {
  const result = await getUserCapacity(userId, excludeTaskId)
  const hours  = Number(estimatedHours ?? 0)
  const wouldExceed = hours > 0 && result.committedHours + hours > result.weeklyCapacity

  return {
    ...result,
    wouldExceed,
    warning: wouldExceed
      ? `Assigning this task (${hours}h) would bring ${userId}'s committed hours to ${result.committedHours + hours}h, exceeding the ${result.weeklyCapacity}h weekly capacity.`
      : result.warning,
  }
}
