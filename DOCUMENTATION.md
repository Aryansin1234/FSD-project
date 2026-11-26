# SkillForge — Technical Documentation

> **Full-stack workforce skills management platform**  
> Next.js 16 · TypeScript · PostgreSQL · Prisma 7 · HMAC-SHA256 Auth

**GitHub Repository:** [https://github.com/Aryansin1234/FSD-project](https://github.com/Aryansin1234/FSD-project)

---

## Table of Contents

1. [Project Overview](#1-project-overview)
2. [Technology Stack](#2-technology-stack)
3. [System Architecture](#3-system-architecture)
4. [Database Schema & Relationships](#4-database-schema--relationships)
5. [Authentication & Session Management](#5-authentication--session-management)
6. [User Roles & Access Control](#6-user-roles--access-control)
7. [API Reference](#7-api-reference)
8. [Feature Deep-Dives](#8-feature-deep-dives)
   - [8.1 Registration & Approval](#81-registration--approval-flow)
   - [8.2 Task Lifecycle](#82-task-lifecycle)
   - [8.3 Effort Logging & Timesheets](#83-effort-logging--timesheets)
   - [8.4 Skills Management](#84-skills-management)
   - [8.5 Projects](#85-projects)
   - [8.6 Analytics & Reporting](#86-analytics--reporting)
   - [8.7 Notifications & Audit Trail](#87-notifications--audit-trail)
   - [8.8 Career Path](#88-career-path)
   - [8.9 Team Page](#89-team-page)
   - [8.10 Admin Panel](#810-admin-panel)
   - [8.11 Approvals Page](#811-approvals-page)
9. [Demo Simulation System](#9-demo-simulation-system)
10. [UI Components](#10-ui-components)
11. [File Structure](#11-file-structure)
12. [Environment Setup](#12-environment-setup)
13. [Running the Application](#13-running-the-application)
14. [Demo Credentials](#14-demo-credentials)
15. [Craft Analyser Compliance](#15-craft-analyser-compliance)
16. [Development History](#16-development-history)

---

## 1. Project Overview

**SkillForge** is a full-stack workforce intelligence platform for organisations to manage employees, track task assignments, capture work effort (timesheets), monitor team health through burnout risk scoring, and gain analytical insight into team capabilities.

The application fully implements the **Craft Analyser (CA)** standard — a workforce task management specification covering employee onboarding, task lifecycle, effort capture with manager approval, and reporting. Beyond the CA standard, SkillForge adds skills profiling, career path planning, project management, real-time analytics, notifications, and an audit trail.

### Who Uses It

| Role | Key Responsibilities |
|------|---------------------|
| **Employee** | Register · log effort · view assigned tasks · submit weekly timesheets · manage skills · plan career |
| **Manager** | Approve registrations · create & assign tasks · approve timesheets · manage team · view analytics · review pending approvals |
| **Admin** | Full system access — all manager capabilities plus audit logs, user management, and skills taxonomy |

---

## 2. Technology Stack

| Layer | Technology | Notes |
|-------|-----------|-------|
| Framework | Next.js 16.3.6 (App Router, Turbopack) | `proxy.ts` replaces deprecated `middleware.ts` |
| Language | TypeScript 5 | Strict mode |
| Database | PostgreSQL 16 | Homebrew on macOS |
| ORM | Prisma 7 (with `@prisma/adapter-pg`) | Explicit pg driver adapter required in v7 |
| Auth | Custom HMAC-SHA256 signed cookies | Node.js `crypto` module — no NextAuth |
| Password Hashing | bcryptjs | Cost factor 12 (prod), 6 (simulation) |
| Email | nodemailer | Console fallback when `EMAIL_HOST` unset |
| UI Components | Tailwind CSS · shadcn/ui · Radix UI | Dark-mode aware |
| Charts | Recharts | AreaChart, BarChart, LineChart, RadarChart |
| Drag & Drop | @dnd-kit/core | Kanban board |
| Runtime | Node.js 20+ | |

> **Next.js 16 Breaking Change:** `middleware.ts` is deprecated. The route guard is in `src/proxy.ts` and the exported function is named `proxy` (not `middleware`).

---

## 3. System Architecture

### High-Level Overview

```mermaid
graph TD
    subgraph Browser["Browser"]
        AuthPages["Auth Pages\nlogin · register"]
        DashPages["Dashboard Pages\n12 React client components"]
        SimCtrl["SimulationController\nfloating demo widget (collapsed by default)"]
    end

    subgraph NextJS["Next.js 16 — App Router"]
        Proxy["src/proxy.ts\nRoute Guard"]
        APIRoutes["src/app/api/\n35+ route handlers"]
    end

    subgraph LibLayer["src/lib/"]
        SessionLib["session.ts\nHMAC-SHA256 cookies"]
        EmailLib["email.ts\nnodemailer wrapper"]
        PrismaLib["prisma.ts\nDB client singleton"]
    end

    PostgreSQL[("PostgreSQL\n12 tables")]
    SMTP["📧 SMTP\n(or console fallback)"]

    AuthPages -->|"POST /api/auth/login"| APIRoutes
    DashPages -->|"fetch() → all /api/*"| APIRoutes
    SimCtrl -->|"POST /api/simulate"| APIRoutes
    Proxy -->|"valid sf_session"| DashPages
    Proxy -->|"missing/invalid cookie → 307"| AuthPages
    APIRoutes --> SessionLib
    APIRoutes --> EmailLib
    APIRoutes --> PrismaLib
    PrismaLib --> PostgreSQL
    EmailLib --> SMTP
```

### Request Lifecycle

```mermaid
sequenceDiagram
    participant B as Browser
    participant P as proxy.ts
    participant A as API Route
    participant S as session.ts
    participant DB as PostgreSQL

    B->>P: GET /dashboard/tasks
    P->>P: Read sf_session cookie
    P->>P: Verify HMAC-SHA256 signature
    alt Cookie valid & not expired
        P->>B: Serve page (200)
        B->>A: fetch('/api/tasks')
        A->>S: getSession()
        S-->>A: { userId, role, exp }
        A->>DB: prisma.task.findMany(...)
        DB-->>A: Task[]
        A-->>B: JSON response
    else Cookie missing / invalid
        P->>B: 307 Redirect → /login
    end
```

---

## 4. Database Schema & Relationships

### Entity Relationship Diagram

```mermaid
erDiagram
    DEPARTMENT {
        uuid id PK
        varchar name
        uuid parentId FK
        uuid headId FK
    }
    USER {
        uuid id PK
        varchar email UK
        varchar passwordHash
        varchar firstName
        varchar lastName
        UserRole role
        uuid departmentId FK
        uuid managerId FK
        boolean isActive
        timestamp createdAt
    }
    SKILL {
        uuid id PK
        varchar name
        varchar slug UK
        SkillCategory category
        boolean isActive
    }
    USER_SKILL {
        uuid id PK
        uuid userId FK
        uuid skillId FK
        int proficiency
        SkillSource source
        boolean verified
        timestamp lastUsedAt
    }
    SKILL_ENDORSEMENT {
        uuid id PK
        uuid userSkillId FK
        uuid endorsedBy FK
        varchar comment
    }
    PROJECT {
        uuid id PK
        varchar name
        ProjectStatus status
        uuid ownerId FK
        date startDate
        date endDate
    }
    PROJECT_MEMBER {
        uuid id PK
        uuid projectId FK
        uuid userId FK
        timestamp addedAt
    }
    TASK {
        uuid id PK
        uuid projectId FK
        varchar title
        TaskStatus status
        TaskPriority priority
        uuid createdById FK
        uuid assignedToId FK
        date deadline
        decimal estimatedHours
    }
    TASK_REQUIRED_SKILL {
        uuid id PK
        uuid taskId FK
        uuid skillId FK
        int minProficiency
        SkillImportance importance
    }
    EFFORT_LOG {
        uuid id PK
        uuid userId FK
        uuid taskId FK
        date date
        decimal hours
        EffortStatus status
        uuid approvedById FK
    }
    BURNOUT_SNAPSHOT {
        uuid id PK
        uuid userId FK
        date weekStart
        decimal riskScore
        BurnoutBand riskBand
        json contributingFactors
    }
    NOTIFICATION {
        uuid id PK
        uuid userId FK
        NotificationType type
        varchar title
        text message
        boolean read
        varchar href
    }
    AUDIT_LOG {
        uuid id PK
        uuid actorId FK
        varchar action
        varchar entityType
        varchar entityId
        json oldValues
        json newValues
    }

    DEPARTMENT ||--o{ USER : "employs"
    DEPARTMENT ||--o{ DEPARTMENT : "parent of"
    USER }o--o| USER : "reports to (manager)"
    USER ||--o{ USER_SKILL : "has"
    USER ||--o{ EFFORT_LOG : "logs"
    USER ||--o{ BURNOUT_SNAPSHOT : "tracked by"
    USER ||--o{ NOTIFICATION : "receives"
    USER ||--o{ PROJECT : "owns"
    USER ||--o{ AUDIT_LOG : "actor in"
    USER ||--o{ PROJECT_MEMBER : "member via"
    SKILL ||--o{ USER_SKILL : "used in"
    SKILL ||--o{ TASK_REQUIRED_SKILL : "required by"
    USER_SKILL ||--o{ SKILL_ENDORSEMENT : "endorsed via"
    PROJECT ||--o{ TASK : "contains"
    PROJECT ||--o{ PROJECT_MEMBER : "has members"
    TASK ||--o{ TASK_REQUIRED_SKILL : "requires"
    TASK ||--o{ EFFORT_LOG : "logged against"
```

### `project_members` Table

Explicit many-to-many join table between projects and users, introduced in migration `add_project_members`.

```prisma
model ProjectMember {
  id        String   @id @default(uuid())
  projectId String
  userId    String
  addedAt   DateTime @default(now())

  project   Project  @relation(fields: [projectId], references: [id], onDelete: Cascade)
  user      User     @relation(fields: [userId], references: [id], onDelete: Cascade)

  @@unique([projectId, userId])
}
```

Cascades ensure that deleting a project removes its `ProjectMember` rows automatically.

### `task_assignments` Table *(new — migration `add_capacity_tracking`)*

Tracks the full assignment history of every task. Each row represents one assignment period — `unassignedAt` is null while the assignment is active and filled when the task is reassigned or completed.

```prisma
model TaskAssignment {
  id           String    @id @default(uuid())
  taskId       String
  assignedToId String
  assignedById String
  assignedAt   DateTime  @default(now())
  unassignedAt DateTime?
  note         String?
}
```

This table enables:
- Full audit trail of who was assigned a task and when
- Detecting high-churn tasks (frequently reassigned) as a burnout signal
- Accurate capacity-blocking: a user's timeline is locked for the duration of each active assignment

### `org_policies` Table *(new — migration `add_capacity_tracking`)*

Stores organisation-wide configurable thresholds. Admins edit these live from the Admin → Settings tab; they drive server-side validation logic.

```prisma
model OrgPolicy {
  key   String  @unique   -- e.g. 'weekly_capacity_hours'
  value String            -- e.g. '40'
  label String            -- human-readable label shown in the UI
}
```

| Key | Default | Purpose |
|-----|---------|---------|
| `weekly_capacity_hours` | `40` | Max hours per week per employee; used in capacity blocking |
| `max_daily_hours` | `10` | Cross-task daily effort cap; enforced on effort POST |
| `effort_future_days` | `2` | How many days ahead an employee can log effort |

### Enum Types

| Enum | Values |
|------|--------|
| `UserRole` | `employee` · `manager` · `admin` · `executive` |
| `SkillCategory` | `technical` · `soft` · `domain` · `certification` · `tool` |
| `SkillSource` | `self` · `manager` · `ai_inferred` · `certification` · `peer` |
| `TaskStatus` | `open` · `assigned` · `in_progress` · `review` · `completed` · `cancelled` |
| `TaskPriority` | `critical` · `high` · `medium` · `low` |
| `ProjectStatus` | `planning` · `active` · `on_hold` · `completed` · `archived` |
| `EffortStatus` | `draft` · `submitted` · `approved` · `rejected` |
| `BurnoutBand` | `low` · `medium` · `high` · `critical` |
| `NotificationType` | `task_assigned` · `effort_approved` · `burnout_alert` · `skill_suggestion` · `deadline_reminder` · `task_overdue` |

---

## 5. Authentication & Session Management

SkillForge uses **custom HMAC-SHA256 signed cookies** — no JWT library or NextAuth dependency.

### Cookie Structure

```
sf_session = base64(payload) . hmac_sha256(payload, SESSION_SECRET)
```

The payload is `JSON.stringify({ userId, role, exp })` where `exp` is a Unix timestamp (7 days from login).

### Authentication Flow

```mermaid
sequenceDiagram
    participant U as User (Browser)
    participant L as /api/auth/login
    participant S as session.ts
    participant DB as PostgreSQL

    U->>L: POST { email, password }
    L->>DB: findUnique({ email })
    DB-->>L: User record
    L->>L: bcrypt.compare(password, hash)
    alt Password correct & isActive = true
        L->>S: createSession(userId, role)
        S->>S: sign({ userId, role, exp })
        S->>U: Set-Cookie: sf_session=... (httpOnly, 7d)
        L-->>U: 200 { id, firstName, lastName, role }
    else Wrong password
        L-->>U: 401 Invalid credentials
    else Account not approved
        L-->>U: 403 Account not yet approved
    end
```

### Session Verification (every protected route)

```mermaid
flowchart LR
    A[Incoming Request] --> B{sf_session\ncookie present?}
    B -->|No| C[307 → /login]
    B -->|Yes| D{HMAC\nsignature valid?}
    D -->|No| C
    D -->|Yes| E{Token\nexpired?}
    E -->|Yes| C
    E -->|No| F[Serve protected resource]
```

### Key Files

| File | Responsibility |
|------|---------------|
| `src/lib/session.ts` | `createSession()`, `getSession()`, `destroySession()`, `getSessionFromHeader()` |
| `src/proxy.ts` | Intercepts all requests; redirects to `/login` if session missing/invalid |
| `src/app/api/auth/login/route.ts` | Validates credentials, calls `createSession()` |
| `src/app/api/auth/logout/route.ts` | Calls `destroySession()`, redirects |

---

## 6. User Roles & Access Control

### Role-Based Sidebar Navigation

Each role sees a distinct sidebar. Managers no longer have access to the full Admin Panel; they get a dedicated Approvals page instead.

```mermaid
graph TD
    subgraph Employee["👤 Employee Sidebar"]
        E1[Overview]
        E2[Tasks]
        E3[Effort Log]
        E4[My Skills]
        E5[Projects]
        E6[Career Path]
    end

    subgraph Manager["👔 Manager Sidebar"]
        M1[Overview]
        M2[Tasks]
        M3[Projects]
        M4[Effort Log]
        M5[Reports]
        M6[Analytics]
        M7[Team]
        M8["— Administration —"]
        M9["Approvals (live badge)"]
    end

    subgraph AdminExec["🛡 Admin / Executive Sidebar"]
        A1[Overview]
        A2[Tasks]
        A3[Projects]
        A4[Effort Log]
        A5[Reports]
        A6[Analytics]
        A7[Team]
        A8["— Administration —"]
        A9["Approvals (live badge)"]
        A10[Admin Panel]
    end
```

### Page-Level Access Matrix

```mermaid
graph LR
    subgraph Pages["Protected Pages"]
        OV["/overview"]
        TK["/tasks"]
        EF["/effort"]
        SK["/skills"]
        PR["/projects"]
        AN["/analytics"]
        CA["/career"]
        RP["/reports"]
        TM["/team"]
        AP["/approvals"]
        AD["/admin"]
    end

    EMP["👤 Employee"]
    MGR["👔 Manager"]
    ADM["🛡 Admin"]

    EMP -->|read + write own data| OV
    EMP -->|view + drag own tasks| TK
    EMP -->|log effort + submit week| EF
    EMP -->|view + manage own skills| SK
    EMP -->|view| PR
    EMP -->|view own analytics| AN
    EMP -->|full access| CA

    MGR -->|all employee rights| OV
    MGR -->|create + assign tasks| TK
    MGR -->|approve timesheets| EF
    MGR -->|view team skills| SK
    MGR -->|create + edit + delete projects| PR
    MGR -->|team analytics| AN
    MGR -->|task reports + CSV| RP
    MGR -->|search + deallocate| TM
    MGR -->|approve/reject registrations| AP

    ADM -->|everything manager can do| AD
    ADM -->|audit log access| AD
    ADM -->|user management| AD
    ADM -->|skills taxonomy| AD
```

---

## 7. API Reference

The application exposes **35+ route handlers** across 9 resource groups.

### 7.1 Authentication

| Method | Route | Auth | Description |
|--------|-------|------|-------------|
| `POST` | `/api/auth/login` | Public | Verify credentials, set `sf_session` cookie |
| `POST` | `/api/auth/logout` | Any | Clear `sf_session` cookie |
| `POST` | `/api/auth/register` | Public | Create inactive user, email manager |
| `GET` | `/api/auth/me` | Any | Current user with skills + burnout snapshot |

**Login request/response:**
```json
// POST /api/auth/login
{ "email": "aryan.singh@skillforge.io", "password": "demo1234" }

// 200 OK
{ "id": "...", "firstName": "Aryan", "lastName": "Singh", "role": "employee" }
// 401 — wrong password
// 403 — account pending approval
```

**Register request:**
```json
// POST /api/auth/register
{
  "email": "new.user@example.com",
  "password": "mypassword",
  "firstName": "New",
  "lastName": "User",
  "role": "employee",
  "managerId": "user-varun-001"
}
// 201 { "pending": true, "userId": "..." }
```

**`GET /api/auth/me` response shape:**
```json
{
  "id": "...",
  "firstName": "Aryan",
  "lastName": "Singh",
  "email": "aryan.singh@skillforge.io",
  "role": "employee",
  "bio": "...",
  "location": "Bengaluru, India",
  "department": { "name": "Engineering" },
  "manager": { "id": "...", "firstName": "Varun", "lastName": "D" },
  "skills": [
    {
      "id": "...", "skillId": "skill-react", "skillName": "React",
      "category": "technical", "proficiency": 5,
      "source": "self", "verified": true, "endorsements": 8,
      "lastUsed": "2026-09-25"
    }
  ],
  "burnoutSnapshot": { "riskScore": 28, "riskBand": "low", "weekStart": "2026-09-22" }
}
```

---

### 7.2 Users

| Method | Route | Auth | Description |
|--------|-------|------|-------------|
| `GET` | `/api/users` | Any | List active users; `?search=` `?managerId=` |
| `GET` | `/api/users/managers` | Any | List all managers and admins |
| `GET` | `/api/users/pending` | Manager+ | Inactive (unapproved) users |
| `GET` | `/api/users/available` | Manager+ | Active users not yet on a team |
| `PATCH` | `/api/users/[id]` | Admin | Edit user: `role`, `managerId`, `departmentId`, `isActive`, `firstName`, `lastName`. Writes audit log. |
| `POST` | `/api/users/[id]/approve` | Manager+ | Activate user + audit log + notification |
| `POST` | `/api/users/[id]/reject` | Manager+ | Delete pending user record |
| `POST` | `/api/users/[id]/deallocate` | Manager+ | Set `managerId = null` |
| `POST` | `/api/users/[id]/allocate` | Manager+ | Add user to manager's team |

**PATCH `/api/users/[id]` request:**
```json
{
  "role": "manager",
  "managerId": "user-varun-001",
  "departmentId": "dept-engineering",
  "isActive": true,
  "firstName": "Aryan",
  "lastName": "Singh"
}
```
All fields are optional — only provided fields are updated. The old and new values are written to `audit_logs`.

---

### 7.3 User Skills

| Method | Route | Auth | Description |
|--------|-------|------|-------------|
| `GET` | `/api/users/skills` | Any | Current user's skills with endorsement counts |
| `POST` | `/api/users/skills` | Any | Add skill (upsert on userId+skillId+source='self') |
| `PATCH` | `/api/users/skills/[id]` | Owner | Update proficiency + lastUsedAt |
| `DELETE` | `/api/users/skills/[id]` | Owner | Remove skill from profile |

**POST body:** `{ "skillId": "skill-react", "proficiency": 4 }`  
**PATCH body:** `{ "proficiency": 5 }` (must be 1–5)

---

### 7.4 Tasks

| Method | Route | Auth | Description |
|--------|-------|------|-------------|
| `GET` | `/api/tasks` | Any | List tasks; `?status=` `?assignedTo=` `?projectId=` |
| `POST` | `/api/tasks` | Any | Create task; on assignment: capacity check + audit log + notification |
| `PATCH` | `/api/tasks/[id]` | Any (assignment: Manager+) | Update status, assignee, priority, startDate, deadline |
| `DELETE` | `/api/tasks/[id]` | Manager+ | Delete task |
| `GET` | `/api/tasks/reports` | Any | Counts by status + overdue list |

**Assignment RBAC:** Only `manager`, `admin`, and `executive` roles may change `assignedToId`. Employees updating other fields (status, notes) are permitted.

**Capacity check on assignment:** When `assignedToId` is set, the API checks the employee's committed hours (sum of `estimatedHours` on all active tasks) against the `weekly_capacity_hours` policy. The response always includes a `capacityWarning` field (`null` when within capacity, a human-readable string when over capacity). Assignment still proceeds — the warning is advisory, not a hard block, letting managers make the final call.

**Assignment side-effects (every assignment write):**
1. `task_assignments` row created (or previous row closed via `unassignedAt`)
2. `audit_logs` row written (`action: 'task.assigned'`)
3. In-app `task_assigned` notification for the new assignee
4. Email via `taskAssignedEmail`

**Status-change side-effects:**
- Any status change → `audit_logs` row written (`action: 'task.status_changed'`)
- Status → `completed` → `task.actualHours` auto-updated from effort logs + skill suggestions fired for the assignee (see §8.2)

Task objects include `startDate`:
```json
{
  "id": "...",
  "title": "Payment Gateway Integration",
  "status": "in_progress",
  "startDate": "2026-11-25",
  "deadline": "2026-12-10",
  "estimatedHours": 24,
  "actualHours": 8,
  "capacityWarning": null,
  "createdBy": { "id": "...", "firstName": "Varun", "lastName": "D" },
  "assignedTo": { "id": "...", "firstName": "Arjun", "lastName": "Sharma" }
}
```

**Task report response:**
```json
{
  "counts": { "open": 3, "assigned": 2, "in_progress": 4, "review": 1, "completed": 12, "cancelled": 0 },
  "overdue": [ /* Task objects with deadline < now and status != completed */ ]
}
```

---

### 7.5 Effort Logs

| Method | Route | Auth | Description |
|--------|-------|------|-------------|
| `GET` | `/api/effort` | Any | Effort logs for user+week; `?userId=` `?weekStart=YYYY-MM-DD` |
| `POST` | `/api/effort` | Any | Upsert log on (userId, taskId, date); enforces future-date window + daily cap |
| `POST` | `/api/effort/submit-week` | Any | Set all draft logs for week to `submitted` |
| `GET` | `/api/effort/pending` | Manager+ | Submitted logs from direct reports |
| `PATCH` | `/api/effort/[id]/approve` | Manager+ | Set to `approved` + email + audit log + notification + auto-update `task.actualHours` |
| `PATCH` | `/api/effort/[id]/reject` | Manager+ | Set to `rejected` |
| `DELETE` | `/api/effort/[id]` | Owner | Delete a **draft** effort log entry (rejected if status ≠ draft) |

**Future-date restriction:** Driven by `effort_future_days` org policy (default 2). Previously hardcoded.

**Daily cross-task cap:** When creating or updating an effort log, the API sums all existing logs for `(userId, date)` across **all tasks**. If `existing_total + new_hours > max_daily_hours` (default 10h from org policy), the request is rejected with a descriptive error.

**`actualHours` auto-update:** When a manager approves an effort log, the API recalculates `SUM(hours WHERE taskId=X AND status='approved')` and writes it to `tasks.actualHours`. This keeps actual vs estimated hours accurate for analytics and project health.

**Log effort request:**
```json
{
  "taskId": "task-001",
  "date": "2026-11-23",
  "hours": 6.5,
  "notes": "Completed Stripe webhook handlers"
}
```

---

### 7.6 Projects

| Method | Route | Auth | Description |
|--------|-------|------|-------------|
| `GET` | `/api/projects` | Any | All projects with computed health, team size, task counts, `members` array |
| `POST` | `/api/projects` | Manager+ | Create project; ownerId = session.userId; accepts `memberIds: string[]` |
| `GET` | `/api/projects/[id]` | Any | Single project with full task list |
| `PATCH` | `/api/projects/[id]` | Manager+ | Update name, description, status, dates; `memberIds: string[]` replaces team |
| `DELETE` | `/api/projects/[id]` | Manager+ | Delete project (cascades to tasks + project_members) |

**Project health computation:**

```mermaid
flowchart TD
    A{Project status\ncompleted or planning?} -->|Yes| ON[on_track]
    A -->|No| B{endDate\npast now?}
    B -->|Yes| DL[delayed]
    B -->|No| C{startDate\nset?}
    C -->|No| ON
    C -->|Yes| D{actualProgress <\nexpectedProgress - 15%?}
    D -->|Yes| AR[at_risk]
    D -->|No| ON
```

**POST/PATCH with members:**
```json
{
  "name": "Platform Rewrite",
  "status": "active",
  "memberIds": ["user-arjun-001", "user-zara-001", "user-yuki-001"]
}
```
The `memberIds` array **replaces** the entire project membership — existing members not in the list are removed.

---

### 7.7 Skills Taxonomy

| Method | Route | Auth | Description |
|--------|-------|------|-------------|
| `GET` | `/api/skills` | Any | All active skills from taxonomy |
| `POST` | `/api/skills` | Any | Create skill (name + category); deduplicates by name — returns existing if slug matches |
| `PATCH` | `/api/skills/[id]` | Admin | Edit skill name, category, or `isActive` |
| `DELETE` | `/api/skills/[id]` | Admin | Hard-delete skill; blocked if any `UserSkill` references it — deactivate instead |

**POST body:**
```json
{ "name": "OpenTelemetry", "category": "tool" }
```
Returns `{ "id": "...", "name": "OpenTelemetry", ... }`. If a skill with the same slug already exists, the existing record is returned with status `200` (not `201`).

---

### 7.8 Departments

| Method | Route | Auth | Description |
|--------|-------|------|-------------|
| `GET` | `/api/departments` | Any | List all departments (id, name, parentId) |

---

### 7.9 Analytics, Notifications & Audit

| Method | Route | Auth | Description |
|--------|-------|------|-------------|
| `GET` | `/api/analytics` | Any | Workload · velocity · burnout trends · skill heatmap · KPIs |
| `GET` | `/api/notifications` | Any | Current user's notifications (up to 20); `?unread=true` filter |
| `PATCH` | `/api/notifications` | Any | Mark read: `{ id }` for one, `{ all: true }` for all |
| `GET` | `/api/audit` | Manager+ | Recent audit logs; `?entityType=` `?action=` `?actorId=` `?dateFrom=YYYY-MM-DD` `?dateTo=YYYY-MM-DD` `?limit=` |
| `GET` | `/api/simulate` | Any | Simulation status (nextIdx, total, log) |
| `POST` | `/api/simulate` | Any | Fire next simulation event |
| `DELETE` | `/api/simulate` | Any | Reset simulation + clean up all sim-created data |
| `GET` | `/api/users/[id]/availability` | Any | Capacity info for a user: committed hours, logged hours, available hours, utilization % |
| `GET` | `/api/org-policies` | Any | List all org policies |
| `PATCH` | `/api/org-policies` | Admin | Update a policy value: `{ key, value }` |

**Analytics workload fix:** `workload` now reports both `hours` (logged this week) and `committed` (sum of `estimatedHours` on active tasks). Utilization uses whichever is higher, so a newly assigned employee who hasn't started logging yet correctly shows as partially allocated.

**Analytics response shape:**
```json
{
  "workload":  [{ "name": "Aryan Singh", "hours": 38, "committed": 32, "utilization": 95, "capacity": 40 }],
  "velocity":  [{ "week": "W39", "completed": 8, "planned": 10 }],
  "burnoutSnapshots": [{ "userId": "...", "name": "Marcus Johnson", "riskScore": 74, "riskBand": "high" }],
  "burnoutTrend":    [{ "week": "W39", "aryan": 28, "marcus": 74, "priya": 15 }],
  "skillHeatmap":    { "members": ["Aryan","Marcus",...], "skills": ["React","Node.js",...], "matrix": [[5,4,...]] },
  "kpis":            { "effortCompliance": 87, "teamUtilization": 72, "matchAcceptance": 0, "timeToAssign": 0, "overAllocatedCount": 1 }
}
```

**`GET /api/users/[id]/availability` response:**
```json
{
  "userId": "...",
  "name": "Arjun Sharma",
  "weeklyCapacity": 40,
  "committedHours": 24,
  "loggedHoursThisWeek": 18,
  "availableHours": 16,
  "utilization": 60,
  "overAllocated": false,
  "activeTasks": 2,
  "activeTaskDetails": [
    { "id": "...", "title": "Payment Gateway", "status": "in_progress", "estimatedHours": 16, "deadline": "2026-12-10", "priority": "high" }
  ]
}
```

**Audit log filters (all optional, combinable):**

| Parameter | Example | Description |
|-----------|---------|-------------|
| `entityType` | `?entityType=task` | Filter by entity type |
| `action` | `?action=effort.approved` | Filter by specific action string |
| `actorId` | `?actorId=user-varun-001` | Filter by who performed the action |
| `dateFrom` | `?dateFrom=2026-11-01` | Logs on or after this date |
| `dateTo` | `?dateTo=2026-11-30` | Logs on or before this date |
| `limit` | `?limit=50` | Max records (default 100) |

---

## 8. Feature Deep-Dives

### 8.1 Registration & Approval Flow

```mermaid
flowchart TD
    A([Employee visits /register]) --> S1[Step 1\nPersonal Info\nname · email · password]
    S1 --> S2[Step 2\nWork Details\nrole · department · bio]
    S2 --> S3[Step 3\nSelect Manager\nfetched from /api/users/managers]
    S3 --> SUB{Submit}
    SUB --> DB1[User created\nisActive: false]
    DB1 --> EM1[📧 Email sent to Manager]
    EM1 --> PEND([Pending Approval screen shown])

    MGR([Manager opens /approvals or Admin Panel]) --> TAB[Pending Approvals Tab]
    TAB --> DEC{Decision}
    DEC -->|Approve| ACT[isActive: true\nAudit log written\nNotification created]
    ACT --> EM2[📧 Approval email to Employee]
    EM2 --> LOGIN([Employee can now login])
    DEC -->|Reject| DEL[User record deleted permanently]
```

---

### 8.2 Task Lifecycle

```mermaid
stateDiagram-v2
    direction LR
    [*] --> open : Manager creates task
    open --> assigned : Manager assigns employee\n(capacity check · email · notification · audit log)
    assigned --> in_progress : Employee starts work\n(drag card on Kanban)
    in_progress --> review : Employee submits for review\n(drag to Review column)
    review --> completed : Manager approves\n(actualHours auto-updated · skill suggestions fired)
    review --> in_progress : Needs rework\n(drag back)
    open --> cancelled : Task cancelled
    in_progress --> cancelled : Task cancelled
    completed --> [*]
    cancelled --> [*]
```

**Timeline blocking:** When a task is assigned to an employee, a `task_assignments` record is created immediately. The assignment remains open (`unassignedAt = null`) until the task is completed or reassigned. The capacity helper (`src/lib/capacity.ts`) reads all open `task_assignments` to compute committed hours before allowing new assignments.

**Kanban columns and their `TaskStatus` values:**

| Column Label | `TaskStatus` value |
|---|---|
| Open | `open` |
| Assigned | `assigned` |
| In Progress | `in_progress` |
| Review | `review` |
| Done | `completed` |

Dragging a card between columns calls `PATCH /api/tasks/[id]` with `{ status: newStatus }`.

**On completion (`status → completed`):**
1. Open `task_assignments` record closed (`unassignedAt` set to now)
2. `task.actualHours` recalculated from all effort logs for this task
3. Required skills not yet in the assignee's profile → `skill_suggestion` notifications created

**Task card footer** shows both **Created By** and **Assigned To** on every card, and list view has separate columns for each. The `createdBy` field is included in all task API responses.

**Start Date field:** Tasks now have an optional `startDate` (alongside `deadline`), giving a full `[start → end]` date range. This enables the capacity system to know *when* an employee is committed. Both fields appear in the create and edit task forms.

---

### 8.3 Effort Logging & Timesheets

```mermaid
stateDiagram-v2
    direction LR
    [*] --> draft : Employee logs hours\n(POST /api/effort)
    draft --> draft : Employee edits hours in grid\n(click cell → edit modal)
    draft --> [*] : Employee deletes entry\n(DELETE /api/effort/[id])
    draft --> submitted : Submit Week button\n(POST /api/effort/submit-week)
    submitted --> approved : Manager approves\n(PATCH /api/effort/[id]/approve)\nEmail + Notification + Audit
    submitted --> rejected : Manager rejects\n(PATCH /api/effort/[id]/reject)
    rejected --> draft : Employee re-logs corrected hours
    approved --> [*]
```

**Date restriction:** The API rejects effort log dates more than 2 days in the future. This is enforced both via the HTML `max` attribute on the date input and server-side in the POST handler.

**Weekly grid structure:** Effort is grouped into a Monday–Sunday grid. Each cell represents (task × day). Hours are upserted, so re-submitting the same day/task updates the existing record.

**Editing draft entries:** Clicking any draft cell in the grid opens an edit modal where the employee can update hours or notes. The same modal has a **Delete** button that calls `DELETE /api/effort/[id]`. Only `draft` status entries can be edited or deleted.

**Submit Week validation:** The Submit Week button checks the state of the current week before proceeding:

| Scenario | Result |
|----------|--------|
| No effort logs at all | "Nothing to Submit" modal — cannot proceed |
| All entries already submitted/approved | "Already Submitted" modal — cannot proceed |
| Mix of draft + submitted | Proceeds normally (submits only the drafts) |
| Has draft entries | Proceeds normally |

---

### 8.4 Skills Management

```mermaid
flowchart LR
    subgraph Sources["Skill Sources"]
        SELF["self\n(user adds via combobox)"]
        MGR["manager\n(assigned by manager)"]
        AI["ai_inferred\n(detected from task tags)"]
        CERT["certification\n(formal qualification)"]
        PEER["peer\n(endorsed by teammate)"]
    end

    subgraph DB["user_skills table"]
        US["UserSkill\n(userId, skillId, source)\nUnique per combination"]
    end

    subgraph UI["Skills Page"]
        RADAR["Skill Radar Chart"]
        LIST["Skill list with\nproficiency bars"]
        COMBO["Add Skill combobox\n(search existing OR create new)"]
        UPDATE["Click proficiency level\n→ PATCH immediately (optimistic)"]
        REMOVE["Remove → confirmation modal\n→ DELETE (optimistic)"]
    end

    SELF -->|POST /api/users/skills| DB
    DB -->|GET /api/users/skills| UI
    UPDATE -->|PATCH /api/users/skills/[id]| DB
    REMOVE -->|DELETE /api/users/skills/[id]| DB
```

**Add Skill combobox:** The Add Skill form is a searchable combobox. As the user types:
- Existing matching skills appear in the dropdown.
- If the typed name does not match any existing skill, an **"Add '[name]' as new skill"** option appears at the bottom.
- Selecting that option calls `POST /api/skills` to create the skill in the taxonomy, then immediately adds it to the user's profile.
- A category picker is shown only when creating a new skill.

**Optimistic updates:** Proficiency changes and skill removals are reflected in the UI immediately, before the API call completes. If the call fails, the UI reverts to the previous state.

**Remove confirmation:** Removing a skill triggers a proper in-app modal dialog (not `window.confirm()`). The user must confirm before the DELETE is sent.

**`POST /api/skills` access:** Any authenticated user can create skills in the taxonomy (not admin-only). The endpoint deduplicates by name slug.

**Proficiency scale:**

| Level | Label |
|-------|-------|
| 1 | Beginner |
| 2 | Novice |
| 3 | Intermediate |
| 4 | Advanced |
| 5 | Expert |

---

### 8.5 Projects

The Projects page shows real-time computed health for each project.

**Layout:** Full-width 3-column grid (the AI Team Optimizer sidebar panel has been removed).

**Filter tabs:** All · Active · Planning · At Risk · Completed

**Project cards show:**
- Project name, description, status badge, health indicator
- Stacked member avatars (from `project_members`)
- Task counts and progress bar
- **Edit** and **Delete** buttons (manager/owner only)

**Member management in create/edit dialog:**
- Search users by name — results appear as a dropdown
- Select a user to add them as a chip
- Remove chips with ×
- On save, the full `memberIds` array is sent to the API

**Health status:**

| Health | Condition |
|--------|-----------|
| `on_track` | Actual progress ≥ expected progress − 15% |
| `at_risk` | Actual progress < expected progress − 15% |
| `delayed` | Past `endDate` and not completed |

**Delete project:** Available from the project card (manager only). Calls `DELETE /api/projects/[id]`, which cascades to tasks and `project_members`.

---

### 8.6 Analytics & Reporting

#### Analytics Page (4 tabs — all backed by real DB data)

| Tab | Data Source | Charts |
|-----|------------|--------|
| **Overview** | `/api/analytics` | Workload bar chart · Velocity area chart · 4 KPI cards |
| **Burnout Analysis** | `/api/analytics` | Per-member risk gauge cards · 5-week trend line chart |
| **Skill Heatmap** | `/api/analytics` | Team × skills proficiency matrix · gap summary cards |
| **Velocity** | `/api/analytics` | Weekly planned vs completed bar chart · summary stats |

#### Analytics Computation Logic

```mermaid
flowchart TD
    DB[(PostgreSQL)]

    DB -->|effortLogs this week| WL["Workload\nhours per user\nutilization = hours/40 × 100"]
    DB -->|tasks grouped by updatedAt week| VL["Velocity\ncompleted + created\nper ISO week (last 6)"]
    DB -->|burnout_snapshots| BT["Burnout Trend\nriskScore per member\nper week (last 5)"]
    DB -->|user_skills| SH["Skill Heatmap\nproficiency matrix\nteam × top-8 skills"]

    WL --> API["/api/analytics"]
    VL --> API
    BT --> API
    SH --> API
    API --> Page["analytics/page.tsx"]
```

#### Reports Page (Craft Analyser requirement)

4 tabs on `/reports`, all backed by `/api/tasks/reports`:

| Tab | Filter |
|-----|--------|
| Pending | `status = 'open'` |
| Open (In Progress) | `status = 'in_progress'` or `'review'` |
| Closed | `status = 'completed'` |
| Overdue | `deadline < now` and `status != 'completed'` |

**CSV Export** generates a downloadable file from the current tab's data.

---

### 8.7 Notifications & Audit Trail

#### Notification Types & Triggers

| Type | Trigger |
|------|---------|
| `task_assigned` | `POST /api/tasks` with `assignedToId` set |
| `effort_approved` | `PATCH /api/effort/[id]/approve` |
| `burnout_alert` | Simulation or manual burnout snapshot at `critical` band |
| `skill_suggestion` | Seeded or simulation event |
| `deadline_reminder` | Seeded or future scheduler |

The **Topbar notification bell** fetches `/api/notifications` on mount and on each dropdown open. Clicking a notification marks it read (`PATCH /api/notifications { id }`) and navigates to `href`.

#### Audit Trail

Every significant action writes to `audit_logs`:

| Action | Written By |
|--------|-----------|
| `user.approved` | `POST /api/users/[id]/approve` |
| `user.edited` | `PATCH /api/users/[id]` |
| `effort.approved` | `PATCH /api/effort/[id]/approve` |
| `effort.submitted` | Simulation (also written by manual submit) |
| `task.assigned` | `POST /api/tasks` and `PATCH /api/tasks/[id]` *(now live, not simulation-only)* |
| `task.status_changed` | `PATCH /api/tasks/[id]` on any status transition |
| `policy.updated` | `PATCH /api/org-policies` |
| `user.created` | Seed data |
| `skill.added` | Seed data |

Viewable in Admin → Audit Logs tab (admin only), with filters for entity type, action, actor, and date range.

---

### 8.8 Career Path

The Career Path page (`/career`) uses real user data from `/api/auth/me` and stores state in `localStorage`.

- **Current Position banner** — real role, department, skill count, computed skill score
- **Skill Gap Radar** — real proficiency levels vs role requirements
- **Skills Assessment** — gaps computed dynamically: `met = userProficiency >= required`
- **Target Role selection** — persists in `localStorage` so the page reopens at the last selected role
- **Match score** — computed dynamically from real user skills vs role requirements (not hardcoded)
- **Milestone tracking** — click any learning milestone to mark it done/undone; state persists in `localStorage`
- **Data transparency banner** — explains which data comes from the DB (real skills, role) vs curated (role requirements, learning paths)

> **AI references removed:** The "AI Recommendations" panel, "AI Generated" badge, and "AI-Suggested Career Paths" label have been removed. The page is now framed as curated guidance with dynamic skill-match scoring.

---

### 8.9 Team Page

The Team page has been redesigned with two view modes and richer member cards.

#### View Modes

| Mode | Description |
|------|-------------|
| **Grid** | Rich member cards — coloured avatar, role badge, task count (colour-coded by load), skill count, burnout gauge bar, top skills |
| **List** | Compact table — name, role, department, task count, burnout band, actions |

Toggle between modes with the view switcher in the top-right of the page.

#### Filters

- **Search** — filter by member name
- **Risk** — All · At Risk (high or critical burnout band only)
- **Role** — All · Employee · Manager

#### Burnout Alert Banner

When any team member is at `high` or `critical` burnout risk, a banner appears at the top of the page listing the at-risk members with a mini gauge for each.

#### Add Member Dialog

Improved styling on the Add Member dialog. Searches users via `/api/users/available` and adds them to the manager's team via `POST /api/users/[id]/allocate`.

---

### 8.10 Admin Panel

The Admin Panel (`/admin`) is accessible to `admin` and `executive` roles only. It has **5 fully functional tabs**:

#### Users Tab

| Feature | Details |
|---------|---------|
| View all users | Active and inactive users listed in a searchable table |
| Search | Filter by name or email |
| Edit user | Opens a modal to change role, manager, department, name, and active status. Calls `PATCH /api/users/[id]`. Writes audit log. |
| CSV export | Downloads the current filtered user list as CSV |

#### Pending Approvals Tab

| Feature | Details |
|---------|---------|
| List pending | Shows all `isActive: false` users with registration date and selected manager |
| Approve | Confirmation modal → `POST /api/users/[id]/approve` → activates user, sends email, writes audit log |
| Reject | Confirmation modal → `POST /api/users/[id]/reject` → permanently deletes the pending record |

#### Skills Taxonomy Tab *(new)*

| Feature | Details |
|---------|---------|
| View all skills | Table shows all skills including inactive ones, with category and status |
| Add new skill | Name + category picker → `POST /api/skills` |
| Inline edit | Edit skill name or category in-place → `PATCH /api/skills/[id]` |
| Toggle active/inactive | Switch → `PATCH /api/skills/[id] { isActive: false/true }` |

#### Audit Logs Tab

| Feature | Details |
|---------|---------|
| View logs | Paginated audit log with actor, action, entity, timestamp |
| Date range filter | `dateFrom` and `dateTo` date pickers |
| Action filter | Dropdown of distinct action values |
| Entity filter | Filter by entity type (user, task, effort, etc.) |
| CSV export | Downloads filtered log as CSV |

#### Settings Tab *(upgraded from read-only)*

| Feature | Details |
|---------|---------|
| Workforce Policies | Live-editable org policies fetched from `org_policies` table |
| Edit policy value | Inline number input → `PATCH /api/org-policies { key, value }` → audit log |
| System Settings | Read-only display of auth, email, session config |

**Editable policies:**

| Policy Key | Default | What it controls |
|---|---|---|
| `weekly_capacity_hours` | 40 | Per-employee weekly capacity used in timeline blocking |
| `max_daily_hours` | 10 | Cross-task daily effort cap enforced on effort POST |
| `effort_future_days` | 2 | How many days ahead effort can be logged |

---

### 8.11 Approvals Page

**Route:** `/approvals` — accessible to `manager`, `admin`, and `executive` roles.

A lightweight pending-approvals page designed for managers who do not have access to the full Admin Panel. Provides the same approve/reject functionality as the Admin → Pending Approvals tab:

- Lists all pending (unapproved) user registrations
- Approve button → confirmation modal → `POST /api/users/[id]/approve`
- Reject button → confirmation modal → `POST /api/users/[id]/reject`
- Live badge in the sidebar showing the count of pending approvals (fetched from `/api/users/pending`)
- Auto-refreshes when the simulation fires approval events (via `useSimRefresh`)

---

## 9. Demo Simulation System

The simulation provides a scripted 25-event sequence that writes real data to the database, allowing stakeholders to see the platform in action without manual data entry.

### SimulationController

The floating `SimulationController` widget **starts collapsed** (a minimised pill) by default. Click the pill to expand the full control panel. This keeps the demo UI clean until the presenter is ready.

### Architecture

```mermaid
sequenceDiagram
    participant UI as SimulationController
    participant API as /api/simulate
    participant DB as PostgreSQL
    participant Ps as Subscribed Pages

    UI->>API: POST (fire next event)
    API->>DB: Prisma upsert / update / create
    DB-->>API: Success
    API-->>UI: { label, type, emoji, nextIdx, total }
    UI->>Ps: window.dispatchEvent('skillforge:sim')
    Ps->>Ps: Call their fetch function (useSimRefresh hook)
    Ps->>Ps: Re-render with fresh data
```

### Speed Controls

| Button | Interval | Use Case |
|--------|----------|----------|
| ⏸ Pause | Stopped | Manual stepping |
| 🐢 Slow | 8 seconds | Presentation / walkthrough |
| ▶ Normal | 3 seconds | Live demo |
| ⚡ Fast | 1 second | Quick overview |
| 🚀 Turbo | 350 ms | Stress test / time-lapse |

**Step** fires one event immediately. **Reset** deletes all simulation-created data and resets the counter to 0.

### 25-Event Sequence

```mermaid
timeline
    title Simulation Event Sequence
    section New Hires
        Event 0  : Arjun Sharma registered (Bengaluru, India)
        Event 1  : Zara Khan registered (London, UK)
        Event 2  : Yuki Tanaka registered (Tokyo, Japan)
    section Approvals
        Event 3  : Varun D approves Arjun Sharma
        Event 4  : Varun D approves Zara Khan
        Event 7  : Varun D approves Yuki Tanaka
    section Task Assignment
        Event 5  : Payment Gateway Integration → Arjun
        Event 8  : API Rate Limiting Module → Zara
        Event 12 : Mobile App Authentication → Yuki
    section Effort Logging
        Event 6  : Arjun logs 7h on Payment Gateway
        Event 10 : Zara logs 5h on API Rate Limiting
        Event 11 : Arjun submits week (draft → submitted)
        Event 13 : Varun approves Arjun's timesheet
    section More Hires
        Event 9  : Ahmed Hassan registered (Cairo, Egypt)
        Event 14 : Admin approves Ahmed Hassan
        Event 15 : Sofia Martinez registered (Barcelona, Spain)
    section Task Progress
        Event 16 : Payment Gateway → In Progress
        Event 17 : Real-time Data Visualisation → Ahmed
        Event 18 : API Rate Limiting → Review
    section Alerts
        Event 19 : Marcus burnout → CRITICAL (82/100) · Sofia approved
    section Round 2
        Event 20 : Rahul Gupta registered (Mumbai, India)
        Event 21 : Ananya Krishnan registered (Chennai, India)
        Event 22 : Liam O'Brien registered (Dublin, Ireland)
        Event 23 : Rahul approved · Infra Audit task → Liam
        Event 24 : Payment Gateway → Review
```

### Simulation Users (all use password `demo1234` after approval)

| Name | Location | Speciality |
|------|----------|-----------|
| Arjun Sharma | 🇮🇳 Bengaluru, India | Full-stack · cloud systems |
| Zara Khan | 🇬🇧 London, UK | Frontend · accessible design |
| Yuki Tanaka | 🇯🇵 Tokyo, Japan | Mobile · React Native · Swift |
| Ahmed Hassan | 🇪🇬 Cairo, Egypt | DevOps · cloud infrastructure |
| Sofia Martinez | 🇪🇸 Barcelona, Spain | Backend · distributed systems |
| Rahul Gupta | 🇮🇳 Mumbai, India | Data engineering · ML pipelines |
| Ananya Krishnan | 🇮🇳 Chennai, India | QA · enterprise quality |
| Liam O'Brien | 🇮🇪 Dublin, Ireland | Platform engineering · Kubernetes |

### Auto-Refresh Hook

Pages subscribe to simulation events via a lightweight hook:

```ts
// src/hooks/useSimRefresh.ts
export function useSimRefresh(callback: () => void) {
  const ref = useRef(callback)
  ref.current = callback
  useEffect(() => {
    const handler = () => ref.current()
    window.addEventListener('skillforge:sim', handler)
    return () => window.removeEventListener('skillforge:sim', handler)
  }, [])
}
```

Pages with live updates: **Overview**, **Tasks** (Kanban), **Team**, **Admin** (pending approvals + user list), **Approvals**.

---

## 10. UI Components

### AppSelect

**File:** `src/components/ui/app-select.tsx`

A custom dropdown component that replaces all native `<select>` elements throughout the application.

**Features:**
- Keyboard navigable (arrow keys, Enter, Escape)
- Theme-aware (light/dark mode)
- Checkmark on the currently selected item
- Consistent styling with the rest of the shadcn/ui component set
- Accessible — proper ARIA roles

**Usage:**
```tsx
<AppSelect
  value={selectedRole}
  onChange={setSelectedRole}
  options={[
    { value: 'employee', label: 'Employee' },
    { value: 'manager', label: 'Manager' },
    { value: 'admin', label: 'Admin' },
  ]}
  placeholder="Select a role"
/>
```

### Confirmation Modals

All destructive actions use proper in-app modal dialogs — no `window.confirm()` calls anywhere in the codebase. This applies to:

| Action | Modal trigger |
|--------|--------------|
| Remove skill from profile | Skill list → Remove button |
| Delete draft effort entry | Effort grid cell edit modal → Delete button |
| Approve/reject user registration | Approvals page and Admin → Pending tab |
| Delete project | Project card → Delete button |
| Edit user (admin) | Admin → Users tab → Edit button |

### useSimRefresh Hook

**File:** `src/hooks/useSimRefresh.ts`

Lightweight hook that listens for the `skillforge:sim` custom DOM event (dispatched by `SimulationController` after each event fires) and calls the provided callback, triggering a data refetch. See [Section 9](#9-demo-simulation-system) for the full implementation.

---

## 11. File Structure

```
skillforge/
├── prisma/
│   ├── schema.prisma              12-model schema with enums (ProjectMember added)
│   ├── seed.ts                    Idempotent seed (Aryan Singh, Varun D, + others)
│   └── migrations/
│       ├── ...                    Earlier migration files
│       └── add_project_members/   Adds project_members table
│
├── src/
│   ├── proxy.ts                   Next.js 16 route guard (replaces middleware.ts)
│   ├── types/index.ts             Shared TypeScript interfaces (Task includes createdBy)
│   ├── hooks/
│   │   └── useSimRefresh.ts       Simulation refresh hook
│   │
│   ├── lib/
│   │   ├── prisma.ts              PrismaClient singleton (pg driver adapter)
│   │   ├── session.ts             HMAC-SHA256 cookie auth
│   │   ├── email.ts               nodemailer wrapper + console fallback
│   │   ├── capacity.ts            Capacity helpers: getUserCapacity, checkAssignmentCapacity, getOrgPolicy
│   │   ├── utils.ts               cn() helper
│   │   └── mock-data.ts           Legacy mock data (analytics/career fallback only)
│   │
│   ├── components/
│   │   ├── SimulationController.tsx   Floating demo widget (collapsed pill by default)
│   │   ├── layout/
│   │   │   ├── Sidebar.tsx            Role-based nav; Approvals badge; Admin Panel for admin/exec only
│   │   │   └── Topbar.tsx             Search + live notifications + dark mode
│   │   └── ui/
│   │       ├── app-select.tsx         Custom dropdown (replaces native <select>)
│   │       └── ...                    shadcn/ui components (button, badge, dialog, etc.)
│   │
│   └── app/
│       ├── layout.tsx                 Root layout
│       ├── page.tsx                   Root redirect → /overview
│       │
│       ├── (auth)/
│       │   ├── login/page.tsx         Real credential check · demo quick-select buttons
│       │   └── register/page.tsx      3-step form · manager selection · pending screen
│       │
│       ├── (dashboard)/
│       │   ├── layout.tsx             Sidebar + SimulationController mount
│       │   ├── overview/page.tsx      Stats cards · recent tasks · effort chart
│       │   ├── tasks/page.tsx         Kanban board · DnD · New Task dialog · createdBy + assignedTo on cards
│       │   ├── effort/page.tsx        Weekly grid · edit/delete drafts · Submit Week validation · approvals
│       │   ├── team/page.tsx          Grid/list toggle · burnout alert banner · role + risk filters · member cards
│       │   ├── admin/page.tsx         5 tabs: Users · Pending · Skills Taxonomy · Audit Logs · Settings
│       │   ├── approvals/page.tsx     Manager-facing pending approvals (no full admin access needed)
│       │   ├── reports/page.tsx       4-tab reports · CSV export
│       │   ├── projects/page.tsx      Full-width grid · filter tabs · member chips · edit + delete
│       │   ├── skills/page.tsx        Skill radar · combobox add · optimistic updates · remove modal
│       │   ├── analytics/page.tsx     Workload · velocity · burnout · heatmap
│       │   └── career/page.tsx        Dynamic match score · localStorage persistence · milestone tracking
│       │
│       └── api/
│           ├── auth/
│           │   ├── login/route.ts
│           │   ├── logout/route.ts
│           │   ├── register/route.ts
│           │   └── me/route.ts
│           ├── users/
│           │   ├── route.ts
│           │   ├── managers/route.ts
│           │   ├── pending/route.ts
│           │   ├── available/route.ts
│           │   ├── skills/route.ts
│           │   ├── skills/[id]/route.ts
│           │   └── [id]/
│           │       ├── route.ts           PATCH — edit user (admin)
│           │       ├── approve/route.ts
│           │       ├── reject/route.ts
│           │       ├── deallocate/route.ts
│           │       ├── allocate/route.ts
│           │       └── availability/route.ts  GET committed/available hours for assign dialog
│           ├── tasks/
│           │   ├── route.ts               Capacity check + audit log + assignment history on create
│           │   ├── reports/route.ts
│           │   └── [id]/route.ts          RBAC on assignment · audit log · skill suggestions on complete
│           ├── effort/
│           │   ├── route.ts               Daily cross-task cap · policy-driven future-date window
│           │   ├── submit-week/route.ts
│           │   ├── pending/route.ts
│           │   └── [id]/
│           │       ├── route.ts           DELETE — delete draft entry
│           │       ├── approve/route.ts   Auto-updates task.actualHours on approval
│           │       └── reject/route.ts
│           ├── projects/
│           │   ├── route.ts               GET members array; POST accepts memberIds; over-alloc health
│           │   └── [id]/route.ts          PATCH memberIds; DELETE (cascade)
│           ├── skills/
│           │   ├── route.ts               GET + POST (any authed user; deduplicates)
│           │   └── [id]/route.ts          PATCH + DELETE (admin only)
│           ├── departments/route.ts        GET all departments
│           ├── analytics/route.ts          Committed hours in workload; overAllocatedCount KPI
│           ├── notifications/route.ts
│           ├── audit/route.ts             Extended filters: dateFrom, dateTo, action, actorId
│           ├── org-policies/route.ts      GET all policies; PATCH one (admin only)
│           └── simulate/route.ts
│
├── .env                           DATABASE_URL, SESSION_SECRET, EMAIL_*
├── .env.example                   Template for new setups
├── docker-compose.yml             PostgreSQL container (alternative to Homebrew)
├── next.config.ts
├── prisma.config.ts
├── tsconfig.json
└── package.json
```

---

## 12. Environment Setup

### `.env` file

```env
DATABASE_URL="postgresql://YOUR_USERNAME@127.0.0.1:5432/skillforge"
NODE_ENV="development"

# Session secret — must be at least 32 characters
SESSION_SECRET="skillforge_session_secret_key_min32chars_here"

# Email — leave all blank to use console.log fallback in development
EMAIL_HOST=""
EMAIL_PORT="587"
EMAIL_USER=""
EMAIL_PASS=""
EMAIL_FROM="SkillForge <noreply@skillforge.io>"
```

### Database Setup — macOS (Homebrew PostgreSQL)

```bash
# 1. Start PostgreSQL service
brew services start postgresql@16

# 2. Create the database
createdb skillforge

# 3. Set DATABASE_URL and run migrations
export DATABASE_URL="postgresql://$(whoami)@127.0.0.1:5432/skillforge"
npx prisma migrate deploy

# 4. Seed demo data (idempotent — safe to re-run)
npx prisma db seed
```

### Database Setup — Docker

```bash
# Start PostgreSQL container
docker-compose up -d

# Run migrations and seed
export DATABASE_URL="postgresql://postgres:postgres@localhost:5432/skillforge"
npx prisma migrate deploy
npx prisma db seed
```

---

## 13. Running the Application

```bash
# Install dependencies
npm install

# Start the development server (Turbopack)
export DATABASE_URL="postgresql://$(whoami)@127.0.0.1:5432/skillforge"
npm run dev
```

Application available at: **http://localhost:3000**

The root page (`/`) redirects to `/overview`. Unauthenticated requests to any `/dashboard` route are redirected to `/login` by `proxy.ts`.

### Available Scripts

| Script | Description |
|--------|-------------|
| `npm run dev` | Start dev server with Turbopack |
| `npm run build` | Production build |
| `npm start` | Start production server |
| `npx prisma studio` | Open Prisma DB GUI at localhost:5555 |
| `npx prisma db seed` | Re-seed demo data (idempotent) |
| `npx prisma migrate dev` | Create a new migration |

---

## 14. Demo Credentials

### Pre-seeded Accounts (password: `demo1234`)

| Email | Name | Role | Location | Access |
|-------|------|------|----------|--------|
| `admin@skillforge.io` | Admin | Admin | — | Full system access |
| `varun.d@skillforge.io` | Varun D | Manager | Mumbai, India 🇮🇳 | Approve registrations · manage team · approve timesheets |
| `aryan.singh@skillforge.io` | Aryan Singh | Employee | Bengaluru, India 🇮🇳 | Log effort · view tasks · manage skills |
| `marcus.johnson@skillforge.io` | Marcus Johnson | Employee | — | Log effort · view tasks (high burnout risk in seed data) |
| `priya.patel@skillforge.io` | Priya Patel | Employee | — | Log effort · view tasks |
| `david.kim@skillforge.io` | David Kim | Employee | — | Log effort · view tasks |

### Simulation Users (available after running simulation events)

| Email | Name | Location |
|-------|------|----------|
| `arjun.sharma@skillforge.io` | Arjun Sharma | Bengaluru, India 🇮🇳 |
| `zara.khan@skillforge.io` | Zara Khan | London, UK 🇬🇧 |
| `yuki.tanaka@skillforge.io` | Yuki Tanaka | Tokyo, Japan 🇯🇵 |
| `ahmed.hassan@skillforge.io` | Ahmed Hassan | Cairo, Egypt 🇪🇬 |
| `sofia.martinez@skillforge.io` | Sofia Martinez | Barcelona, Spain 🇪🇸 |
| `rahul.gupta@skillforge.io` | Rahul Gupta | Mumbai, India 🇮🇳 |
| `ananya.krishnan@skillforge.io` | Ananya Krishnan | Chennai, India 🇮🇳 |
| `liam.obrien@skillforge.io` | Liam O'Brien | Dublin, Ireland 🇮🇪 |

> Simulation users are **activated** after their approval event fires. All use password `demo1234`. Run **Reset** in the SimulationController to remove them before a fresh demo.

---

## 15. Craft Analyser Compliance

The Craft Analyser (CA) is the workforce task management specification this application is built against. All 23 requirements are fully implemented.

| # | CA Requirement | Implementation | Status |
|---|---------------|----------------|--------|
| 1 | Employee login with real credentials | bcryptjs verification · HMAC-SHA256 session cookie | ✅ |
| 2 | Registration with manager selection | 3-step form · Step 3 fetches `/api/users/managers` | ✅ |
| 3 | Account pending approval after registration | `isActive: false` on register · "Pending Approval" screen | ✅ |
| 4 | Manager notified on new registration | `registrationPendingEmail` via nodemailer | ✅ |
| 5 | Manager approves/rejects new employees | `/approvals` page + Admin → Pending Approvals tab | ✅ |
| 6 | Employee notified on approval | `registrationApprovedEmail` + in-app notification | ✅ |
| 7 | Task definition & allocation | Manager creates via New Task dialog · assigns to employee | ✅ |
| 8 | Employee notified on task assignment | `taskAssignedEmail` + in-app notification | ✅ |
| 9 | Task status lifecycle | Kanban drag-and-drop calls `PATCH /api/tasks/[id]` | ✅ |
| 10 | Effort capture (hours per task per day) | Quick Log form · upsert on (userId, taskId, date) | ✅ |
| 11 | Effort date restriction (max today + 2) | HTML `max` attribute + server-side validation | ✅ |
| 12 | Weekly timesheet submission | Submit Week button → `POST /api/effort/submit-week` | ✅ |
| 13 | Manager approval of effort/timesheets | Pending Approvals section on manager's `/effort` page | ✅ |
| 14 | Employee notified on effort approval | `effortApprovedEmail` + in-app notification + audit log | ✅ |
| 15 | Employee de-allocation | Team page → Remove → `POST /api/users/[id]/deallocate` | ✅ |
| 16 | Employee search | Search input filters via `/api/users?search=` | ✅ |
| 17 | Reports: Pending tasks | Reports → Pending tab (status = open) | ✅ |
| 18 | Reports: Open tasks | Reports → Open tab (in_progress / review) | ✅ |
| 19 | Reports: Closed tasks | Reports → Closed tab (completed) | ✅ |
| 20 | Reports: Overdue tasks | Reports → Overdue tab (deadline past, not completed) | ✅ |
| 21 | CSV export of reports | Export CSV button on Reports page | ✅ |
| 22 | Route protection (unauthenticated redirect) | `src/proxy.ts` → 307 redirect to `/login` | ✅ |
| 23 | Burnout risk monitoring | Burnout snapshots on Team page · Low/Medium/High/Critical | ✅ |

**All 23 Craft Analyser requirements: fully implemented. ✅**

### Beyond CA — Additional Features

| Feature | Where |
|---------|-------|
| Skills taxonomy + user skill profiling | `/skills` · `/api/users/skills` |
| Skill endorsements | `skill_endorsements` table |
| Skills taxonomy management (admin) | Admin → Skills Taxonomy tab · `/api/skills` |
| Career path planning with dynamic gap analysis | `/career` · `localStorage` persistence |
| Project management with health scoring + member management | `/projects` · `/api/projects` · `project_members` table |
| Real-time analytics (workload, velocity, burnout trends, skill heatmap) | `/analytics` · `/api/analytics` |
| In-app notification system | Topbar bell · `/api/notifications` |
| Audit trail with multi-filter support | Admin → Audit Logs · `/api/audit` |
| Demo simulation system (25 events, speed controls, collapsed by default) | `SimulationController` · `/api/simulate` |
| Manager approvals page (no full admin required) | `/approvals` |
| User management by admin (edit role/dept/manager) | Admin → Users tab · `PATCH /api/users/[id]` |
| `AppSelect` custom dropdown component | `src/components/ui/app-select.tsx` |

---

## 16. Development History

### Phase 1 — Analysis
- Reviewed original codebase: pure UI prototype, all pages imported from `mock-data.ts`
- Mapped gaps against Craft Analyser requirements (~60% missing: auth, approval flow, email, effort date restriction, reports)

### Phase 2 — Infrastructure
- Custom HMAC-SHA256 session (`src/lib/session.ts`) — no NextAuth dependency
- nodemailer wrapper with console fallback (`src/lib/email.ts`)
- Next.js 16 route guard (`src/proxy.ts`) — discovered `middleware.ts` deprecated in v16
- `.env` configuration for `SESSION_SECRET` and `EMAIL_*`

### Phase 3 — Core API (CA requirements)
- 22 API route handlers: auth, users, tasks, effort, projects, skills
- Prisma `upsert` for effort logs (idempotent re-logging)
- bcrypt password hashing · role-based guards on all protected routes

### Phase 4 — UI Rewrites (CA requirements)
- Rewrote all 7 original pages to use real API instead of mock data
- 3-step register form with manager selection and pending approval screen
- New Reports page with 4 tabs and CSV export
- Sidebar with real user, Reports link, logout button

### Phase 5 — Extended Features (beyond CA)
- Full Projects API with computed health, team size, task counts; New Project dialog
- User Skills CRUD API; Skills page with working add/update; Career page on real user data
- Analytics API computing workload, velocity, burnout trends, skill heatmap from live DB
- Notifications API + real Topbar bell (fetch, mark read, navigate)
- Audit log API + Admin audit tab
- Extended `/api/auth/me` to include skills and burnout snapshot

### Phase 6 — Demo Simulation
- 25-event scripted sequence writing real data to PostgreSQL
- 8 international employees (India 🇮🇳, UK 🇬🇧, Japan 🇯🇵, Egypt 🇪🇬, Spain 🇪🇸, Ireland 🇮🇪)
- `SimulationController` floating widget with 5 speed levels (Pause → Turbo)
- `useSimRefresh` hook auto-refreshes subscribed pages on each event
- Reset cleans up all simulation-created data (FK-safe cascade delete)

### Phase 7 — Polish, UX Improvements & New Features

#### Identity & Demo
- Demo accounts updated: **Aryan Singh** (employee, Bengaluru 🇮🇳) replaces Sarah Chen; **Varun D** (manager, Mumbai 🇮🇳) replaces Alex Rivera
- `SimulationController` starts **collapsed** (minimised pill) by default

#### Database
- New `project_members` table with `@@unique([projectId, userId])` — explicit project membership replacing implicit ownership model
- Prisma migration: `add_project_members`

#### New API Routes
- `PATCH /api/users/[id]` — admin user editing with audit trail
- `POST /api/skills` — open to all authenticated users (was admin-only); deduplicates by name
- `PATCH /api/skills/[id]`, `DELETE /api/skills/[id]` — admin skill management
- `GET /api/departments` — list all departments
- `DELETE /api/effort/[id]` — delete draft effort entries
- Extended `GET /api/audit` with `dateFrom`, `dateTo`, `action`, `actorId` filters
- `PATCH /api/projects/[id]` with `memberIds` support; `DELETE /api/projects/[id]`
- `POST /api/projects` with `memberIds` support; `GET /api/projects` returns `members` array

#### New Pages
- `/approvals` — manager-facing pending approvals without requiring full admin access

#### Admin Panel
- Completed **Skills Taxonomy tab** (was stub): view all skills, add new, inline edit, toggle active/inactive
- **Users tab**: edit user modal, CSV export
- **Audit Logs tab**: extended with date range, action, and actor filters + CSV export

#### Team Page Redesign
- Two view modes: Grid (rich cards) + List (compact table)
- Burnout alert banner when any member is at high/critical risk
- Filters: Search + Risk + Role

#### Tasks Page
- Both **Created By** and **Assigned To** shown on every task card and in list view

#### Skills Page
- Add Skill form replaced with searchable **combobox** — search existing or create new
- **Optimistic updates** for proficiency changes and removals
- **Remove confirmation modal** (no `window.confirm()`)

#### Effort Log Page
- **Edit draft entries** via click-to-edit in the grid
- **Delete draft entries** from the edit modal
- **Submit Week validation** — guards against submitting empty or already-submitted weeks

#### Career Path Page
- Removed AI Recommendations panel and all "AI Generated" / "AI-Suggested" labels
- Match score now **dynamically computed** from real user skills vs role requirements
- Target role selection and milestone completion persist in `localStorage`
- Data transparency banner added

#### Projects Page
- Removed AI Team Optimizer sidebar
- Full-width 3-column grid layout
- Member management via searchable chip picker in create/edit dialog
- Project cards show stacked member avatars
- Filter tabs: All · Active · Planning · At Risk · Completed
- Edit + Delete per project card

#### UI Components
- `AppSelect` (`src/components/ui/app-select.tsx`) — custom keyboard-navigable dropdown
- All destructive actions use proper in-app confirmation modals

### Key Bug Fixes
- Prisma `Decimal` → JSON string: `hours` returned as `"4"` not `4`, causing `.toFixed()` errors — fixed with `Number()` parsing in effort and overview pages
- Reports page: `/api/tasks/reports` returns `counts` as a plain object — fixed `getCount()` to use `counts[status]` instead of `.find()`
- Sidebar TypeScript: `navItems` type lacked `badge?` property — added explicit interface type
- nodemailer types: installed `@types/nodemailer` to resolve missing module declaration

---

## 17. Logic Improvements (Phase 8)

The following improvements were implemented to close gaps in assignment safety, data integrity, and observability.

### 17.1 Timeline Blocking — Capacity Lock on Assignment

**Problem:** Previously, assigning a task did not reserve any capacity. A manager could assign unlimited concurrent tasks to the same employee.

**Solution:**
- New `task_assignments` table records every assignment with an open/close period (`assignedAt` / `unassignedAt`).
- `src/lib/capacity.ts` exports `getUserCapacity()` and `checkAssignmentCapacity()` — both compute *committed hours* from active (`assigned` / `in_progress` / `review`) tasks, not from logged hours.
- `POST /api/tasks` and `PATCH /api/tasks/[id]` both run a capacity check before writing the assignment. The response includes `capacityWarning: string | null`.
- The **Assign Task dialog** in the Tasks page fetches `GET /api/users/[id]/availability` for every employee and renders a colour-coded utilization bar + committed-hours figure next to each name, so managers see real-time capacity before clicking.

```
Assign Task — "Payment Gateway (16h)"
──────────────────────────────────────
● Arjun Sharma   24h committed · 16h free  ████████░░  60%
⚠ Zara Khan     38h committed · 2h free   ██████████  95%  ← over-allocated
● Yuki Tanaka    8h committed · 32h free   ██░░░░░░░░  20%
```

### 17.2 Daily Cross-Task Effort Cap

**Problem:** The daily `hours <= 24` check was per-row. Logging 8h on Task A and 8h on Task B on the same day would pass both checks individually but total 16h.

**Solution:** `POST /api/effort` now queries `SUM(hours WHERE userId=X AND date=D)` across all tasks before inserting. If `existing + new > max_daily_hours` (default 10h, from org policy), the request is rejected with a descriptive error message.

### 17.3 Task Assignment RBAC

**Problem:** `PATCH /api/tasks/[id]` accepted `assignedToId` from any authenticated user, including employees.

**Solution:** If the request body contains `assignedToId`, the handler checks `session.role`. Non-manager roles receive `403 Forbidden`. Employees may still update `status`, `description`, and other non-assignment fields.

### 17.4 Task Assignment History

**Problem:** `tasks.assignedToId` was a single overwrite FK — reassigning silently lost the previous assignee.

**Solution:** Every assignment write creates a `task_assignments` row. When an assignment is replaced or the task completes, the previous row's `unassignedAt` is set. This enables:
- Full assignment audit trail visible in `audit_logs`
- Capacity queries that accurately reflect current open commitments
- Future analytics on reassignment frequency as a stress signal

### 17.5 Workload Capacity Uses Committed Hours, Not Logged Hours

**Problem:** The AI match scoring's `WorkloadCapacity` factor and the analytics workload chart both read from `effort_logs` (past hours). An employee just assigned three large tasks but not yet logging appeared "available."

**Solution:** `GET /api/analytics` now computes `committed` hours separately (sum of `estimatedHours` on active tasks) alongside `hours` (logged this week). Utilization takes `max(logged, committed)`. The `kpis.overAllocatedCount` field shows how many team members are over their weekly capacity.

### 17.6 Configurable Org Policies (Admin → Settings)

**Problem:** Key thresholds (`weekly_capacity_hours`, `max_daily_hours`, `effort_future_days`) were hardcoded constants.

**Solution:**
- New `org_policies` DB table seeded with defaults.
- `GET /api/org-policies` reads live values; `PATCH /api/org-policies` lets admins change them.
- All server-side logic reads from `getCapacityPolicy()` in `src/lib/capacity.ts`, which falls back to safe defaults if the table is empty.
- Admin → Settings tab now shows editable inline inputs for all three policies with save/cancel controls.

### 17.7 `actualHours` Auto-Updated on Effort Approval

**Problem:** `tasks.actualHours` column existed but was never populated. The estimated-vs-actual comparison in analytics and project health was always null.

**Solution:** `PATCH /api/effort/[id]/approve` now recalculates `SUM(hours WHERE taskId=X AND status='approved')` after approving, then writes the result to `tasks.actualHours`. This keeps the field accurate incrementally without requiring a separate sync job.

### 17.8 Project Health Factors Team Over-Allocation

**Problem:** Project health only compared task completion progress vs. expected timeline. A project with an over-allocated team looked `on_track` today even though the pipeline would stall.

**Solution:** `GET /api/projects` batch-loads committed hours for all project members. If any member's `committedHours >= weeklyCapacity`, the project `computeHealth()` function sets `memberOverAllocated = true`, which nudges the health to `at_risk`. The `memberOverAllocated` flag is also returned in the project response for the UI to surface a tooltip.

### 17.9 Task Assignment Audit Log Always Written

**Problem:** `task.assigned` audit log entries were only written by the demo simulation, never by real user actions.

**Solution:** Both `POST /api/tasks` and `PATCH /api/tasks/[id]` write `audit_logs` with `action: 'task.assigned'` (old + new `assignedToId`). Status transitions write `action: 'task.status_changed'`. Policy edits write `action: 'policy.updated'`.

### 17.10 `GET /api/users/[id]/availability` — New Endpoint

A dedicated endpoint for the assign dialog and any future capacity-aware UI.

Returns: `committedHours`, `loggedHoursThisWeek`, `availableHours`, `weeklyCapacity`, `utilization`, `overAllocated`, `activeTasks`, and a `activeTaskDetails` array with title/status/deadline per active task.

### 17.11 Skill Auto-Discovery on Task Completion (Rule-Based)

**Problem:** `SkillSource.ai_inferred` existed but was never triggered by real events.

**Solution:** When `PATCH /api/tasks/[id]` transitions a task to `completed`, the handler compares the task's `requiredSkills` list against the assignee's current skill profile. For each required skill not already in the profile, a `skill_suggestion` notification is created pointing to `/skills`. This is rule-based (no ML required), idempotent (checks for existing unread suggestions), and fires automatically with zero extra user action.

### Summary of New Files

| File | Purpose |
|------|---------|
| `src/lib/capacity.ts` | Capacity helpers — `getUserCapacity`, `checkAssignmentCapacity`, `getCapacityPolicy` |
| `src/app/api/users/[id]/availability/route.ts` | Full capacity info endpoint for assign dialog |
| `src/app/api/org-policies/route.ts` | GET + PATCH org policies (admin-editable thresholds) |

### Summary of Changed Files

| File | Key Changes |
|------|------------|
| `prisma/schema.prisma` | `startDate` on Task · `task_assignments` table · `org_policies` table · `task_overdue` notification type |
| `prisma/seed.ts` | Seeds `org_policies` with defaults |
| `src/app/api/tasks/route.ts` | Capacity check · audit log · assignment history on create |
| `src/app/api/tasks/[id]/route.ts` | RBAC on assignment · capacity check · audit log · assignment history · skill suggestions on complete · `actualHours` update |
| `src/app/api/effort/route.ts` | Daily cross-task cap · policy-driven future-date window |
| `src/app/api/effort/[id]/approve/route.ts` | Auto-updates `task.actualHours` after approval |
| `src/app/api/analytics/route.ts` | Committed hours in workload · `overAllocatedCount` KPI |
| `src/app/api/projects/route.ts` | Over-allocation factored into project health |
| `src/app/(dashboard)/tasks/page.tsx` | `startDate` field · capacity bars in assign dialog · `openAssignDialog` |
| `src/app/(dashboard)/admin/page.tsx` | Live-editable Settings tab with org policy PATCH |
| `src/types/index.ts` | `startDate` on Task · `task_overdue` notification · `CapacityInfo` · `OrgPolicy` |
