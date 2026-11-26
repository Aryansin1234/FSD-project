import { NextResponse } from 'next/server'
import { getSession } from '@/lib/session'
import { prisma } from '@/lib/prisma'
import { getUserCapacity } from '@/lib/capacity'

function isoWeekLabel(date: Date): string {
  const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()))
  const dayNum = d.getUTCDay() || 7
  d.setUTCDate(d.getUTCDate() + 4 - dayNum)
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1))
  return 'W' + String(Math.ceil((((d.getTime() - yearStart.getTime()) / 86400000) + 1) / 7))
}

function getWeekStart(d: Date): Date {
  const day = d.getDay() || 7
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() - day + 1)
}

function getLastNWeekStarts(n: number): Date[] {
  const starts: Date[] = []
  const now = new Date()
  for (let i = n - 1; i >= 0; i--) {
    const d = new Date(now)
    d.setDate(now.getDate() - i * 7)
    const day = d.getDay() || 7
    starts.push(new Date(d.getFullYear(), d.getMonth(), d.getDate() - day + 1))
  }
  return starts
}

export async function GET() {
  const session = await getSession()
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const requestingUser = await prisma.user.findUnique({
    where: { id: session.userId },
    select: { id: true, role: true, managerId: true },
  })
  if (!requestingUser) return NextResponse.json({ error: 'User not found' }, { status: 404 })

  // Build team member id list
  let teamIds: string[]
  if (['manager', 'admin', 'executive'].includes(requestingUser.role)) {
    const reports = await prisma.user.findMany({
      where: { managerId: session.userId },
      select: { id: true },
    })
    teamIds = [session.userId, ...reports.map(r => r.id)]
  } else {
    const teammates = requestingUser.managerId
      ? await prisma.user.findMany({
          where: { managerId: requestingUser.managerId, id: { not: session.userId } },
          select: { id: true },
        })
      : []
    teamIds = [session.userId, ...teammates.map(t => t.id)]
  }

  const teamMembers = await prisma.user.findMany({
    where: { id: { in: teamIds } },
    select: { id: true, firstName: true, lastName: true, role: true },
  })

  // ── Workload: logged hours this week + committed (planned) hours ─────────
  const weekStart = getWeekStart(new Date())
  const weekEnd = new Date(weekStart)
  weekEnd.setDate(weekEnd.getDate() + 6)

  const effortThisWeek = await prisma.effortLog.findMany({
    where: {
      userId: { in: teamIds },
      date: { gte: weekStart, lte: weekEnd },
    },
    select: { userId: true, hours: true },
  })

  const loggedByUser: Record<string, number> = {}
  for (const log of effortThisWeek) {
    loggedByUser[log.userId] = (loggedByUser[log.userId] ?? 0) + Number(log.hours)
  }

  // Committed hours: sum of estimatedHours on active (non-completed) tasks
  const activeTasks = await prisma.task.findMany({
    where: {
      assignedToId: { in: teamIds },
      status: { in: ['assigned', 'in_progress', 'review'] },
    },
    select: { assignedToId: true, estimatedHours: true },
  })

  const committedByUser: Record<string, number> = {}
  for (const t of activeTasks) {
    if (t.assignedToId) {
      committedByUser[t.assignedToId] = (committedByUser[t.assignedToId] ?? 0) + Number(t.estimatedHours ?? 0)
    }
  }

  const workload = teamMembers.map(m => {
    const logged    = Math.round((loggedByUser[m.id] ?? 0) * 10) / 10
    const committed = Math.round((committedByUser[m.id] ?? 0) * 10) / 10
    // Utilization uses whichever is higher: what's been logged vs what's planned
    const effective = Math.max(logged, committed)
    const utilization = Math.round((effective / 40) * 100)
    return { name: `${m.firstName} ${m.lastName}`, hours: logged, committed, utilization, capacity: 40 }
  })

  // ── Velocity ─────────────────────────────────────────────────────────────
  const sixWeekStarts = getLastNWeekStarts(6)
  const sixWeeksAgo = sixWeekStarts[0]

  const completedTasks = await prisma.task.findMany({
    where: {
      assignedToId: { in: teamIds },
      status: 'completed',
      updatedAt: { gte: sixWeeksAgo },
    },
    select: { updatedAt: true },
  })

  const createdTasks = await prisma.task.findMany({
    where: {
      assignedToId: { in: teamIds },
      createdAt: { gte: sixWeeksAgo },
    },
    select: { createdAt: true },
  })

  const completedByWeek: Record<string, number> = {}
  for (const t of completedTasks) {
    const label = isoWeekLabel(t.updatedAt)
    completedByWeek[label] = (completedByWeek[label] ?? 0) + 1
  }

  const plannedByWeek: Record<string, number> = {}
  for (const t of createdTasks) {
    const label = isoWeekLabel(t.createdAt)
    plannedByWeek[label] = (plannedByWeek[label] ?? 0) + 1
  }

  const velocity = sixWeekStarts.map(ws => {
    const label = isoWeekLabel(ws)
    return { week: label, completed: completedByWeek[label] ?? 0, planned: plannedByWeek[label] ?? 0 }
  })

  // ── Burnout snapshots ─────────────────────────────────────────────────────
  const latestSnapshots = await prisma.burnoutSnapshot.findMany({
    where: { userId: { in: teamIds } },
    orderBy: { weekStart: 'desc' },
  })

  const seenUsers = new Set<string>()
  const burnoutSnapshots = []
  for (const snap of latestSnapshots) {
    if (seenUsers.has(snap.userId)) continue
    seenUsers.add(snap.userId)
    const member = teamMembers.find(m => m.id === snap.userId)
    if (!member) continue
    burnoutSnapshots.push({
      userId: snap.userId,
      name: `${member.firstName} ${member.lastName}`,
      role: member.role,
      riskScore: Number(snap.riskScore),
      riskBand: snap.riskBand,
      contributingFactors: snap.contributingFactors ?? {},
    })
  }

  // ── Burnout trend ─────────────────────────────────────────────────────────
  const fiveWeekStarts = getLastNWeekStarts(5)
  const fiveWeeksAgo = fiveWeekStarts[0]

  const trendSnapshots = await prisma.burnoutSnapshot.findMany({
    where: {
      userId: { in: teamIds },
      weekStart: { gte: fiveWeeksAgo },
    },
    orderBy: { weekStart: 'asc' },
  })

  const trendMap: Record<string, Record<string, number>> = {}
  for (const ws of fiveWeekStarts) {
    trendMap[isoWeekLabel(ws)] = {}
  }
  for (const snap of trendSnapshots) {
    const label = isoWeekLabel(snap.weekStart)
    if (!trendMap[label]) trendMap[label] = {}
    const member = teamMembers.find(m => m.id === snap.userId)
    if (member) {
      trendMap[label][member.firstName.toLowerCase()] = Number(snap.riskScore)
    }
  }

  const burnoutTrend = Object.entries(trendMap).map(([week, scores]) => ({ week, ...scores }))

  // ── Skill heatmap ─────────────────────────────────────────────────────────
  const userSkills = await prisma.userSkill.findMany({
    where: { userId: { in: teamIds } },
    include: { skill: { select: { id: true, name: true } } },
  })

  const skillUsage: Record<string, number> = {}
  for (const us of userSkills) {
    skillUsage[us.skillId] = (skillUsage[us.skillId] ?? 0) + 1
  }

  const top8SkillIds = Object.entries(skillUsage)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 8)
    .map(([id]) => id)

  const skillNames: Record<string, string> = {}
  for (const us of userSkills) {
    skillNames[us.skillId] = us.skill.name
  }

  const proficiencyMap: Record<string, Record<string, number>> = {}
  for (const us of userSkills) {
    if (!proficiencyMap[us.userId]) proficiencyMap[us.userId] = {}
    proficiencyMap[us.userId][us.skillId] = us.proficiency
  }

  const heatmapMembers = teamMembers.map(m => m.firstName)
  const heatmapSkills  = top8SkillIds.map(id => skillNames[id] ?? id)
  const matrix         = teamMembers.map(m =>
    top8SkillIds.map(skillId => proficiencyMap[m.id]?.[skillId] ?? 0)
  )

  const skillHeatmap = { members: heatmapMembers, skills: heatmapSkills, matrix }

  // ── KPIs ──────────────────────────────────────────────────────────────────
  const effortLogsThisWeek = await prisma.effortLog.findMany({
    where: {
      userId: { in: teamIds },
      date: { gte: weekStart, lte: weekEnd },
    },
    select: { status: true },
  })

  const totalLogs    = effortLogsThisWeek.length
  const compliantLogs = effortLogsThisWeek.filter(l => l.status === 'approved' || l.status === 'submitted').length
  const effortCompliance = totalLogs > 0 ? Math.round((compliantLogs / totalLogs) * 100) : 0
  const teamUtilization  = workload.length > 0
    ? Math.round(workload.reduce((sum, w) => sum + w.utilization, 0) / workload.length)
    : 0

  // Over-allocation count (members with committed > capacity)
  const capacityResults = await Promise.all(teamIds.map(uid => getUserCapacity(uid)))
  const overAllocatedCount = capacityResults.filter(c => c.overAllocated).length

  const kpis = { effortCompliance, teamUtilization, matchAcceptance: 0, timeToAssign: 0, overAllocatedCount }

  return NextResponse.json({
    workload,
    velocity,
    burnoutSnapshots,
    burnoutTrend,
    skillHeatmap,
    kpis,
  })
}
