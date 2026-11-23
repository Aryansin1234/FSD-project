/**
 * Demo Simulation API
 * Runs a scripted sequence of realistic workforce events against the live DB.
 * Module-level state persists across requests in the dev server process.
 *
 * GET    /api/simulate  → current status (nextIdx, total, recent log)
 * POST   /api/simulate  → fire the next event in sequence
 * DELETE /api/simulate  → reset state and clean up all sim-created data
 */

import { NextResponse } from 'next/server'
import { getSession } from '@/lib/session'
import { prisma } from '@/lib/prisma'
import bcrypt from 'bcryptjs'

// ── Module-level state ───────────────────────────────────────────────────────
let simIdx = 0
let simLog: Array<{ label: string; type: string; emoji: string; time: string }> = []
let cachedHash: string | null = null

async function demoHash() {
  if (!cachedHash) cachedHash = await bcrypt.hash('demo1234', 6)
  return cachedHash
}

/** Today as UTC midnight Date (safe for Prisma @db.Date) */
function today() {
  const d = new Date()
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()))
}

// ── Sim roster ───────────────────────────────────────────────────────────────
const SIM_USERS = [
  {
    id: 'sim-arjun-001', email: 'arjun.sharma@skillforge.io',
    firstName: 'Arjun', lastName: 'Sharma',
    location: 'Bengaluru, India',
    bio: 'Full-stack engineer passionate about scalable cloud systems.',
  },
  {
    id: 'sim-zara-001', email: 'zara.khan@skillforge.io',
    firstName: 'Zara', lastName: 'Khan',
    location: 'London, UK',
    bio: 'Frontend specialist with a love for accessible, pixel-perfect design.',
  },
  {
    id: 'sim-yuki-001', email: 'yuki.tanaka@skillforge.io',
    firstName: 'Yuki', lastName: 'Tanaka',
    location: 'Tokyo, Japan',
    bio: 'Mobile engineer with deep expertise in React Native and Swift.',
  },
  {
    id: 'sim-ahmed-001', email: 'ahmed.hassan@skillforge.io',
    firstName: 'Ahmed', lastName: 'Hassan',
    location: 'Cairo, Egypt',
    bio: 'DevOps engineer focused on infrastructure reliability and CI/CD.',
  },
  {
    id: 'sim-sofia-001', email: 'sofia.martinez@skillforge.io',
    firstName: 'Sofia', lastName: 'Martinez',
    location: 'Barcelona, Spain',
    bio: 'Backend engineer specialising in distributed systems and microservices.',
  },
  {
    id: 'sim-rahul-001', email: 'rahul.gupta@skillforge.io',
    firstName: 'Rahul', lastName: 'Gupta',
    location: 'Mumbai, India',
    bio: 'Data engineer building ML pipelines and real-time analytics platforms.',
  },
  {
    id: 'sim-ananya-001', email: 'ananya.krishnan@skillforge.io',
    firstName: 'Ananya', lastName: 'Krishnan',
    location: 'Chennai, India',
    bio: 'QA engineer ensuring software quality at enterprise scale.',
  },
  {
    id: 'sim-liam-001', email: 'liam.obrien@skillforge.io',
    firstName: 'Liam', lastName: "O'Brien",
    location: 'Dublin, Ireland',
    bio: 'Platform engineer with Kubernetes and cloud-native infrastructure expertise.',
  },
]

const SIM_TASKS = {
  payment:    { id: 'sim-task-001', title: 'Payment Gateway Integration',    projectId: 'proj-platform-001' },
  rateLimit:  { id: 'sim-task-002', title: 'API Rate Limiting Module',        projectId: 'proj-platform-001' },
  mobileAuth: { id: 'sim-task-003', title: 'Mobile App Authentication',       projectId: 'proj-mobile-001'   },
  dataViz:    { id: 'sim-task-004', title: 'Real-time Data Visualisation',    projectId: 'proj-data-001'     },
  infra:      { id: 'sim-task-005', title: 'DevOps Infrastructure Audit',     projectId: 'proj-platform-001' },
  search:     { id: 'sim-task-006', title: 'Full-text Search with Postgres',  projectId: 'proj-platform-001' },
}

const SIM_USER_IDS = SIM_USERS.map(u => u.id)
const SIM_TASK_IDS = Object.values(SIM_TASKS).map(t => t.id)

// Helper: find user by email or null
async function findUser(email: string) {
  return prisma.user.findUnique({ where: { email } })
}

// ── Event sequence (20 events, cycles on completion) ────────────────────────
type SimEvent = { emoji: string; type: string; label: string; action: () => Promise<void> }

function buildEvents(): SimEvent[] {
  return [
    // ── 0: Arjun Sharma registers ──────────────────────────────────────────
    {
      emoji: '👤', type: 'user_register', label: 'Arjun Sharma registered (Bengaluru, India)',
      action: async () => {
        const hash = await demoHash()
        await prisma.user.upsert({
          where: { email: SIM_USERS[0].email },
          update: { isActive: false },
          create: {
            ...SIM_USERS[0], passwordHash: hash,
            role: 'employee', departmentId: 'dept-eng-001',
            managerId: 'user-alex-001', isActive: false,
          },
        })
      },
    },

    // ── 1: Zara Khan registers ─────────────────────────────────────────────
    {
      emoji: '👤', type: 'user_register', label: 'Zara Khan registered (London, UK)',
      action: async () => {
        const hash = await demoHash()
        await prisma.user.upsert({
          where: { email: SIM_USERS[1].email },
          update: { isActive: false },
          create: {
            ...SIM_USERS[1], passwordHash: hash,
            role: 'employee', departmentId: 'dept-eng-001',
            managerId: 'user-alex-001', isActive: false,
          },
        })
      },
    },

    // ── 2: Yuki Tanaka registers ───────────────────────────────────────────
    {
      emoji: '👤', type: 'user_register', label: 'Yuki Tanaka registered (Tokyo, Japan)',
      action: async () => {
        const hash = await demoHash()
        await prisma.user.upsert({
          where: { email: SIM_USERS[2].email },
          update: { isActive: false },
          create: {
            ...SIM_USERS[2], passwordHash: hash,
            role: 'employee', departmentId: 'dept-eng-001',
            managerId: 'user-alex-001', isActive: false,
          },
        })
      },
    },

    // ── 3: Alex approves Arjun ─────────────────────────────────────────────
    {
      emoji: '✅', type: 'user_approve', label: 'Alex Rivera approved Arjun Sharma',
      action: async () => {
        const user = await findUser(SIM_USERS[0].email)
        if (!user) return
        await prisma.user.update({ where: { id: user.id }, data: { isActive: true } })
        await prisma.auditLog.create({
          data: { actorId: 'user-alex-001', action: 'user.approved', entityType: 'User', entityId: user.id, newValues: { isActive: true } },
        })
        await prisma.notification.create({
          data: { userId: user.id, type: 'task_assigned', title: 'Account Approved!', message: 'Welcome to SkillForge! Alex Rivera has approved your registration.', href: '/overview' },
        })
      },
    },

    // ── 4: Alex approves Zara ──────────────────────────────────────────────
    {
      emoji: '✅', type: 'user_approve', label: 'Alex Rivera approved Zara Khan',
      action: async () => {
        const user = await findUser(SIM_USERS[1].email)
        if (!user) return
        await prisma.user.update({ where: { id: user.id }, data: { isActive: true } })
        await prisma.auditLog.create({
          data: { actorId: 'user-alex-001', action: 'user.approved', entityType: 'User', entityId: user.id, newValues: { isActive: true } },
        })
        await prisma.notification.create({
          data: { userId: user.id, type: 'task_assigned', title: 'Account Approved!', message: 'Welcome to SkillForge! Your account is now active.', href: '/overview' },
        })
      },
    },

    // ── 5: Payment Gateway task → Arjun ───────────────────────────────────
    {
      emoji: '📋', type: 'task_assign', label: '"Payment Gateway Integration" assigned to Arjun',
      action: async () => {
        const user = await findUser(SIM_USERS[0].email)
        if (!user) return
        await prisma.task.upsert({
          where: { id: SIM_TASKS.payment.id },
          update: { assignedToId: user.id, status: 'assigned' },
          create: {
            id: SIM_TASKS.payment.id, title: SIM_TASKS.payment.title,
            description: 'Integrate Stripe payment gateway with checkout, webhooks and refunds.',
            projectId: SIM_TASKS.payment.projectId, priority: 'high',
            status: 'assigned', createdById: 'user-alex-001', assignedToId: user.id,
            deadline: new Date(Date.now() + 7 * 86400000),
          },
        })
        await prisma.notification.create({
          data: { userId: user.id, type: 'task_assigned', title: 'New Task Assigned', message: `You've been assigned "${SIM_TASKS.payment.title}"`, href: '/tasks' },
        })
      },
    },

    // ── 6: Arjun logs 7h ──────────────────────────────────────────────────
    {
      emoji: '⏱️', type: 'effort_log', label: 'Arjun Sharma logged 7h on Payment Gateway',
      action: async () => {
        const user = await findUser(SIM_USERS[0].email)
        if (!user) return
        const task = await prisma.task.findUnique({ where: { id: SIM_TASKS.payment.id } })
        if (!task) return
        await prisma.effortLog.upsert({
          where: { userId_taskId_date: { userId: user.id, taskId: task.id, date: today() } },
          update: { hours: 7 },
          create: { userId: user.id, taskId: task.id, date: today(), hours: 7, status: 'draft', notes: 'Implemented Stripe checkout and webhook event handlers.' },
        })
      },
    },

    // ── 7: Approve Yuki ───────────────────────────────────────────────────
    {
      emoji: '✅', type: 'user_approve', label: 'Alex Rivera approved Yuki Tanaka',
      action: async () => {
        const user = await findUser(SIM_USERS[2].email)
        if (!user) return
        await prisma.user.update({ where: { id: user.id }, data: { isActive: true } })
        await prisma.notification.create({
          data: { userId: user.id, type: 'task_assigned', title: 'Account Approved!', message: 'Welcome to SkillForge! Your account is now active.', href: '/overview' },
        })
      },
    },

    // ── 8: API Rate Limiting → Zara ───────────────────────────────────────
    {
      emoji: '📋', type: 'task_assign', label: '"API Rate Limiting Module" assigned to Zara',
      action: async () => {
        const user = await findUser(SIM_USERS[1].email)
        if (!user) return
        await prisma.task.upsert({
          where: { id: SIM_TASKS.rateLimit.id },
          update: { assignedToId: user.id, status: 'assigned' },
          create: {
            id: SIM_TASKS.rateLimit.id, title: SIM_TASKS.rateLimit.title,
            description: 'Implement sliding window rate limiting with Redis for all public API endpoints.',
            projectId: SIM_TASKS.rateLimit.projectId, priority: 'medium',
            status: 'assigned', createdById: 'user-alex-001', assignedToId: user.id,
            deadline: new Date(Date.now() + 10 * 86400000),
          },
        })
        await prisma.notification.create({
          data: { userId: user.id, type: 'task_assigned', title: 'New Task Assigned', message: `You've been assigned "${SIM_TASKS.rateLimit.title}"`, href: '/tasks' },
        })
      },
    },

    // ── 9: Ahmed Hassan registers ─────────────────────────────────────────
    {
      emoji: '👤', type: 'user_register', label: 'Ahmed Hassan registered (Cairo, Egypt)',
      action: async () => {
        const hash = await demoHash()
        await prisma.user.upsert({
          where: { email: SIM_USERS[3].email },
          update: { isActive: false },
          create: {
            ...SIM_USERS[3], passwordHash: hash,
            role: 'employee', departmentId: 'dept-eng-001',
            managerId: 'user-alex-001', isActive: false,
          },
        })
      },
    },

    // ── 10: Zara logs 5h ──────────────────────────────────────────────────
    {
      emoji: '⏱️', type: 'effort_log', label: 'Zara Khan logged 5h on API Rate Limiting',
      action: async () => {
        const user = await findUser(SIM_USERS[1].email)
        if (!user) return
        const task = await prisma.task.findUnique({ where: { id: SIM_TASKS.rateLimit.id } })
        if (!task) return
        await prisma.effortLog.upsert({
          where: { userId_taskId_date: { userId: user.id, taskId: task.id, date: today() } },
          update: { hours: 5 },
          create: { userId: user.id, taskId: task.id, date: today(), hours: 5, status: 'draft', notes: 'Implemented sliding window algorithm, integrated Redis.' },
        })
      },
    },

    // ── 11: Arjun submits his week ────────────────────────────────────────
    {
      emoji: '📤', type: 'effort_submit', label: "Arjun Sharma submitted week's timesheet",
      action: async () => {
        const user = await findUser(SIM_USERS[0].email)
        if (!user) return
        await prisma.effortLog.updateMany({
          where: { userId: user.id, status: 'draft' },
          data: { status: 'submitted' },
        })
        await prisma.auditLog.create({
          data: { actorId: user.id, action: 'effort.submitted', entityType: 'EffortLog', entityId: user.id, newValues: { status: 'submitted' } },
        })
      },
    },

    // ── 12: Mobile Auth task + Yuki logs 8h ───────────────────────────────
    {
      emoji: '⏱️', type: 'effort_log', label: 'Yuki Tanaka logged 8h on Mobile App Auth',
      action: async () => {
        const user = await findUser(SIM_USERS[2].email)
        if (!user) return
        await prisma.task.upsert({
          where: { id: SIM_TASKS.mobileAuth.id },
          update: { assignedToId: user.id, status: 'in_progress' },
          create: {
            id: SIM_TASKS.mobileAuth.id, title: SIM_TASKS.mobileAuth.title,
            description: 'Implement biometric (Face ID / Fingerprint) and OAuth 2.0 for the mobile app.',
            projectId: SIM_TASKS.mobileAuth.projectId, priority: 'high',
            status: 'in_progress', createdById: 'user-alex-001', assignedToId: user.id,
            deadline: new Date(Date.now() + 14 * 86400000),
          },
        })
        await prisma.effortLog.upsert({
          where: { userId_taskId_date: { userId: user.id, taskId: SIM_TASKS.mobileAuth.id, date: today() } },
          update: { hours: 8 },
          create: { userId: user.id, taskId: SIM_TASKS.mobileAuth.id, date: today(), hours: 8, status: 'draft', notes: 'Integrated Face ID and Google OAuth flows.' },
        })
      },
    },

    // ── 13: Manager approves Arjun's timesheet ────────────────────────────
    {
      emoji: '✅', type: 'effort_approve', label: "Alex Rivera approved Arjun's timesheet",
      action: async () => {
        const user = await findUser(SIM_USERS[0].email)
        if (!user) return
        const logs = await prisma.effortLog.findMany({ where: { userId: user.id, status: 'submitted' }, take: 5 })
        for (const log of logs) {
          await prisma.effortLog.update({ where: { id: log.id }, data: { status: 'approved', approvedById: 'user-alex-001' } })
        }
        if (logs.length > 0) {
          await prisma.auditLog.create({
            data: { actorId: 'user-alex-001', action: 'effort.approved', entityType: 'EffortLog', entityId: user.id, newValues: { count: logs.length, status: 'approved' } },
          })
          await prisma.notification.create({
            data: { userId: user.id, type: 'effort_approved', title: 'Timesheet Approved ✓', message: `Alex Rivera approved your timesheet (${logs.length} entr${logs.length === 1 ? 'y' : 'ies'}).`, href: '/effort' },
          })
        }
      },
    },

    // ── 14: Approve Ahmed ─────────────────────────────────────────────────
    {
      emoji: '✅', type: 'user_approve', label: 'Admin approved Ahmed Hassan (Cairo)',
      action: async () => {
        const user = await findUser(SIM_USERS[3].email)
        if (!user) return
        await prisma.user.update({ where: { id: user.id }, data: { isActive: true } })
        await prisma.auditLog.create({
          data: { actorId: 'user-admin-001', action: 'user.approved', entityType: 'User', entityId: user.id, newValues: { isActive: true } },
        })
        await prisma.notification.create({
          data: { userId: user.id, type: 'task_assigned', title: 'Account Approved!', message: 'Welcome to SkillForge! Your account is now active.', href: '/overview' },
        })
      },
    },

    // ── 15: Sofia Martinez registers ──────────────────────────────────────
    {
      emoji: '👤', type: 'user_register', label: 'Sofia Martinez registered (Barcelona, Spain)',
      action: async () => {
        const hash = await demoHash()
        await prisma.user.upsert({
          where: { email: SIM_USERS[4].email },
          update: { isActive: false },
          create: {
            ...SIM_USERS[4], passwordHash: hash,
            role: 'employee', departmentId: 'dept-eng-001',
            managerId: 'user-alex-001', isActive: false,
          },
        })
      },
    },

    // ── 16: Payment Gateway → in_progress ─────────────────────────────────
    {
      emoji: '🔄', type: 'task_status', label: 'Arjun moved "Payment Gateway" to In Progress',
      action: async () => {
        await prisma.task.update({ where: { id: SIM_TASKS.payment.id }, data: { status: 'in_progress' } }).catch(() => {})
        const user = await findUser(SIM_USERS[0].email)
        if (!user) return
        await prisma.auditLog.create({
          data: { actorId: user.id, action: 'task.status_changed', entityType: 'Task', entityId: SIM_TASKS.payment.id, newValues: { status: 'in_progress' } },
        })
      },
    },

    // ── 17: Data Viz task → Ahmed ─────────────────────────────────────────
    {
      emoji: '📋', type: 'task_assign', label: '"Real-time Data Visualisation" assigned to Ahmed',
      action: async () => {
        const user = await findUser(SIM_USERS[3].email)
        if (!user) return
        await prisma.task.upsert({
          where: { id: SIM_TASKS.dataViz.id },
          update: { assignedToId: user.id, status: 'assigned' },
          create: {
            id: SIM_TASKS.dataViz.id, title: SIM_TASKS.dataViz.title,
            description: 'Build real-time charts using WebSockets and Recharts for the analytics dashboard.',
            projectId: SIM_TASKS.dataViz.projectId, priority: 'high',
            status: 'assigned', createdById: 'user-alex-001', assignedToId: user.id,
            deadline: new Date(Date.now() + 12 * 86400000),
          },
        })
        if (user.isActive) {
          await prisma.notification.create({
            data: { userId: user.id, type: 'task_assigned', title: 'New Task Assigned', message: `You've been assigned "${SIM_TASKS.dataViz.title}"`, href: '/tasks' },
          })
        }
      },
    },

    // ── 18: API Rate Limiting → review ────────────────────────────────────
    {
      emoji: '🔄', type: 'task_status', label: 'Zara moved "API Rate Limiting" to Review',
      action: async () => {
        await prisma.task.update({ where: { id: SIM_TASKS.rateLimit.id }, data: { status: 'review' } }).catch(() => {})
      },
    },

    // ── 19: Burnout alert for Marcus + approve Sofia ───────────────────────
    {
      emoji: '🚨', type: 'burnout_update', label: 'Marcus flagged CRITICAL burnout risk (82/100)',
      action: async () => {
        // Approve Sofia
        const sofia = await findUser(SIM_USERS[4].email)
        if (sofia) {
          await prisma.user.update({ where: { id: sofia.id }, data: { isActive: true } })
          await prisma.notification.create({
            data: { userId: sofia.id, type: 'task_assigned', title: 'Account Approved!', message: 'Welcome to SkillForge! Sofia, your account is active.', href: '/overview' },
          })
        }
        // Update Marcus burnout to critical
        const weekStart = new Date()
        const day = weekStart.getDay() || 7
        weekStart.setDate(weekStart.getDate() - day + 1)
        weekStart.setHours(0, 0, 0, 0)
        await prisma.burnoutSnapshot.upsert({
          where: { userId_weekStart: { userId: 'user-marcus-001', weekStart } },
          update: { riskScore: 82, riskBand: 'critical', contributingFactors: { overtimeHours: 15, activeTasks: 10, deadlineDensity: 7, effortVariance: 18 } },
          create: {
            userId: 'user-marcus-001', weekStart, riskScore: 82, riskBand: 'critical',
            contributingFactors: { overtimeHours: 15, activeTasks: 10, deadlineDensity: 7, effortVariance: 18 },
            modelVersion: '1.0.0',
          },
        })
        // Alert Alex Rivera
        await prisma.notification.create({
          data: { userId: 'user-alex-001', type: 'burnout_alert', title: '⚠️ Burnout Alert', message: "Marcus Johnson reached CRITICAL burnout risk (82/100). Immediate intervention recommended.", href: '/analytics' },
        })
      },
    },

    // ── Bonus round 2 events (20–21) ──────────────────────────────────────

    // ── 20: Rahul Gupta registers ─────────────────────────────────────────
    {
      emoji: '👤', type: 'user_register', label: 'Rahul Gupta registered (Mumbai, India)',
      action: async () => {
        const hash = await demoHash()
        await prisma.user.upsert({
          where: { email: SIM_USERS[5].email },
          update: { isActive: false },
          create: {
            ...SIM_USERS[5], passwordHash: hash,
            role: 'employee', departmentId: 'dept-eng-001',
            managerId: 'user-alex-001', isActive: false,
          },
        })
      },
    },

    // ── 21: Ananya Krishnan registers ─────────────────────────────────────
    {
      emoji: '👤', type: 'user_register', label: 'Ananya Krishnan registered (Chennai, India)',
      action: async () => {
        const hash = await demoHash()
        await prisma.user.upsert({
          where: { email: SIM_USERS[6].email },
          update: { isActive: false },
          create: {
            ...SIM_USERS[6], passwordHash: hash,
            role: 'employee', departmentId: 'dept-eng-001',
            managerId: 'user-alex-001', isActive: false,
          },
        })
      },
    },

    // ── 22: Liam O'Brien registers ────────────────────────────────────────
    {
      emoji: '👤', type: 'user_register', label: "Liam O'Brien registered (Dublin, Ireland)",
      action: async () => {
        const hash = await demoHash()
        await prisma.user.upsert({
          where: { email: SIM_USERS[7].email },
          update: { isActive: false },
          create: {
            ...SIM_USERS[7], passwordHash: hash,
            role: 'employee', departmentId: 'dept-eng-001',
            managerId: 'user-alex-001', isActive: false,
          },
        })
      },
    },

    // ── 23: Approve Rahul + Infra Audit task → Liam ───────────────────────
    {
      emoji: '✅', type: 'user_approve', label: 'Approved Rahul Gupta + Infra task created',
      action: async () => {
        const rahul = await findUser(SIM_USERS[5].email)
        if (rahul) {
          await prisma.user.update({ where: { id: rahul.id }, data: { isActive: true } })
          await prisma.notification.create({
            data: { userId: rahul.id, type: 'task_assigned', title: 'Account Approved!', message: 'Welcome Rahul! Your SkillForge account is now active.', href: '/overview' },
          })
        }
        const liam = await findUser(SIM_USERS[7].email)
        if (liam) {
          await prisma.user.update({ where: { id: liam.id }, data: { isActive: true } })
          await prisma.task.upsert({
            where: { id: SIM_TASKS.infra.id },
            update: { assignedToId: liam.id, status: 'assigned' },
            create: {
              id: SIM_TASKS.infra.id, title: SIM_TASKS.infra.title,
              description: 'Audit and document the entire DevOps infrastructure, identify bottlenecks.',
              projectId: SIM_TASKS.infra.projectId, priority: 'medium',
              status: 'assigned', createdById: 'user-alex-001', assignedToId: liam.id,
              deadline: new Date(Date.now() + 21 * 86400000),
            },
          })
        }
      },
    },

    // ── 24: Payment Gateway task → review ────────────────────────────────
    {
      emoji: '🔄', type: 'task_status', label: 'Arjun moved "Payment Gateway" to Review',
      action: async () => {
        await prisma.task.update({ where: { id: SIM_TASKS.payment.id }, data: { status: 'review' } }).catch(() => {})
      },
    },
  ]
}

const EVENTS = buildEvents()
const TOTAL = EVENTS.length

// ── Route handlers ───────────────────────────────────────────────────────────

export async function GET() {
  return NextResponse.json({ nextIdx: simIdx, total: TOTAL, log: simLog.slice(0, 10) })
}

export async function POST() {
  const session = await getSession()
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const event = EVENTS[simIdx]
  try {
    await event.action()
    const entry = { label: event.label, type: event.type, emoji: event.emoji, time: new Date().toISOString() }
    simLog = [entry, ...simLog].slice(0, 30)
    simIdx = (simIdx + 1) % TOTAL
    return NextResponse.json({ ...entry, nextIdx: simIdx, total: TOTAL })
  } catch (err) {
    console.error(`[simulate] event ${simIdx} failed:`, err)
    simIdx = (simIdx + 1) % TOTAL   // skip failed event and move on
    return NextResponse.json({ error: 'Event failed — skipped', nextIdx: simIdx, total: TOTAL }, { status: 200 })
  }
}

export async function DELETE() {
  const session = await getSession()
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  simIdx = 0
  simLog = []

  // Clean up in FK-safe order
  try {
    await prisma.effortLog.deleteMany({
      where: { OR: [{ userId: { in: SIM_USER_IDS } }, { taskId: { in: SIM_TASK_IDS } }] },
    })
    await prisma.notification.deleteMany({ where: { userId: { in: SIM_USER_IDS } } })
    await prisma.auditLog.deleteMany({
      where: { OR: [{ actorId: { in: SIM_USER_IDS } }, { entityId: { in: SIM_USER_IDS } }] },
    })
    await prisma.taskRequiredSkill.deleteMany({ where: { taskId: { in: SIM_TASK_IDS } } })
    await prisma.task.deleteMany({ where: { id: { in: SIM_TASK_IDS } } })
    await prisma.user.deleteMany({ where: { id: { in: SIM_USER_IDS } } })
  } catch (err) {
    console.error('[simulate reset]', err)
  }

  return NextResponse.json({ ok: true })
}
