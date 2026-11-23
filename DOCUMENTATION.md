# SkillForge — Technical Documentation

> **Full-stack workforce skills management platform**  
> Next.js 16 · TypeScript · PostgreSQL · Prisma 7 · HMAC-SHA256 Auth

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
   - [8.5 Projects & Team Optimizer](#85-projects--team-optimizer)
   - [8.6 Analytics & Reporting](#86-analytics--reporting)
   - [8.7 Notifications & Audit Trail](#87-notifications--audit-trail)
   - [8.8 Career Path](#88-career-path)
9. [Demo Simulation System](#9-demo-simulation-system)
10. [File Structure](#10-file-structure)
11. [Environment Setup](#11-environment-setup)
12. [Running the Application](#12-running-the-application)
13. [Demo Credentials](#13-demo-credentials)
14. [Craft Analyser Compliance](#14-craft-analyser-compliance)
15. [Development History](#15-development-history)

---

## 1. Project Overview

**SkillForge** is a full-stack workforce intelligence platform for organisations to manage employees, track task assignments, capture work effort (timesheets), monitor team health through burnout risk scoring, and gain analytical insight into team capabilities.

The application fully implements the **Craft Analyser (CA)** standard — a workforce task management specification covering employee onboarding, task lifecycle, effort capture with manager approval, and reporting. Beyond the CA standard, SkillForge adds skills profiling, career path planning, project management, real-time analytics, notifications, and an audit trail.

### Who Uses It

| Role | Key Responsibilities |
|------|---------------------|
| **Employee** | Register · log effort · view assigned tasks · submit weekly timesheets · manage skills · plan career |
| **Manager** | Approve registrations · create & assign tasks · approve timesheets · manage team · view analytics |
| **Admin** | Full system access — all manager capabilities plus audit logs and user management |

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
        DashPages["Dashboard Pages\n10 React client components"]
        SimCtrl["SimulationController\nfloating demo widget"]
    end

    subgraph NextJS["Next.js 16 — App Router"]
        Proxy["src/proxy.ts\nRoute Guard"]
        APIRoutes["src/app/api/\n29 route handlers"]
    end

    subgraph LibLayer["src/lib/"]
        SessionLib["session.ts\nHMAC-SHA256 cookies"]
        EmailLib["email.ts\nnodemailer wrapper"]
        PrismaLib["prisma.ts\nDB client singleton"]
    end

    PostgreSQL[("PostgreSQL\n11 tables")]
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
    SKILL ||--o{ USER_SKILL : "used in"
    SKILL ||--o{ TASK_REQUIRED_SKILL : "required by"
    USER_SKILL ||--o{ SKILL_ENDORSEMENT : "endorsed via"
    PROJECT ||--o{ TASK : "contains"
    TASK ||--o{ TASK_REQUIRED_SKILL : "requires"
    TASK ||--o{ EFFORT_LOG : "logged against"
```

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
| `NotificationType` | `task_assigned` · `effort_approved` · `burnout_alert` · `skill_suggestion` · `deadline_reminder` |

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
    MGR -->|create projects| PR
    MGR -->|team analytics| AN
    MGR -->|task reports + CSV| RP
    MGR -->|search + deallocate| TM
    MGR -->|approve/reject registrations| AD

    ADM -->|everything manager can do| AD
    ADM -->|audit log access| AD
```

---

## 7. API Reference

The application exposes **29 route handlers** across 7 resource groups.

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
{ "email": "sarah.chen@skillforge.io", "password": "demo1234" }

// 200 OK
{ "id": "...", "firstName": "Sarah", "lastName": "Chen", "role": "employee" }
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
  "managerId": "user-alex-001"
}
// 201 { "pending": true, "userId": "..." }
```

**`GET /api/auth/me` response shape:**
```json
{
  "id": "...",
  "firstName": "Sarah",
  "lastName": "Chen",
  "email": "sarah.chen@skillforge.io",
  "role": "employee",
  "bio": "...",
  "location": "San Francisco, CA",
  "department": { "name": "Engineering" },
  "manager": { "id": "...", "firstName": "Alex", "lastName": "Rivera" },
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
| `POST` | `/api/users/[id]/approve` | Manager+ | Activate user + audit log + notification |
| `POST` | `/api/users/[id]/reject` | Manager+ | Delete pending user record |
| `POST` | `/api/users/[id]/deallocate` | Manager+ | Set `managerId = null` |
| `POST` | `/api/users/[id]/allocate` | Manager+ | Add user to manager's team |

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
| `POST` | `/api/tasks` | Any | Create task; emails assignee if set |
| `PATCH` | `/api/tasks/[id]` | Any | Update status, assignee, priority, deadline |
| `DELETE` | `/api/tasks/[id]` | Manager+ | Delete task |
| `GET` | `/api/tasks/reports` | Any | Counts by status + overdue list |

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
| `POST` | `/api/effort` | Any | Upsert log on (userId, taskId, date); rejects > today+2 |
| `POST` | `/api/effort/submit-week` | Any | Set all draft logs for week to `submitted` |
| `GET` | `/api/effort/pending` | Manager+ | Submitted logs from direct reports |
| `PATCH` | `/api/effort/[id]/approve` | Manager+ | Set to `approved` + email + audit log + notification |
| `PATCH` | `/api/effort/[id]/reject` | Manager+ | Set to `rejected` |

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
| `GET` | `/api/projects` | Any | All projects with computed health, team size, task counts |
| `POST` | `/api/projects` | Manager+ | Create project; ownerId = session.userId |
| `GET` | `/api/projects/[id]` | Any | Single project with full task list |
| `PATCH` | `/api/projects/[id]` | Manager+ | Update name, description, status, dates |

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

---

### 7.7 Skills, Analytics, Notifications & Audit

| Method | Route | Auth | Description |
|--------|-------|------|-------------|
| `GET` | `/api/skills` | Any | All active skills from taxonomy |
| `GET` | `/api/analytics` | Any | Workload · velocity · burnout trends · skill heatmap · KPIs |
| `GET` | `/api/notifications` | Any | Current user's notifications; `?unread=true` |
| `PATCH` | `/api/notifications` | Any | Mark read; `{ id }` or `{ all: true }` |
| `GET` | `/api/audit` | Manager+ | Recent audit logs with actor; `?entityType=` `?limit=` |
| `GET` | `/api/simulate` | Any | Simulation status (nextIdx, total, log) |
| `POST` | `/api/simulate` | Any | Fire next simulation event |
| `DELETE` | `/api/simulate` | Any | Reset simulation + clean up all sim data |

**Analytics response shape:**
```json
{
  "workload":  [{ "name": "Sarah Chen", "hours": 38, "utilization": 95, "capacity": 40 }],
  "velocity":  [{ "week": "W39", "completed": 8, "planned": 10 }],
  "burnoutSnapshots": [{ "userId": "...", "name": "Marcus Johnson", "riskScore": 74, "riskBand": "high" }],
  "burnoutTrend":    [{ "week": "W39", "sarah": 28, "marcus": 74, "priya": 15 }],
  "skillHeatmap":    { "members": ["Sarah","Marcus",...], "skills": ["React","Node.js",...], "matrix": [[5,4,...]] },
  "kpis":            { "effortCompliance": 87, "teamUtilization": 72, "matchAcceptance": 0, "timeToAssign": 0 }
}
```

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

    MGR([Manager opens Admin Panel]) --> TAB[Pending Approvals Tab]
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
    open --> assigned : Manager assigns employee\n(email notification sent)
    assigned --> in_progress : Employee starts work\n(drag card on Kanban)
    in_progress --> review : Employee submits for review\n(drag to Review column)
    review --> completed : Manager approves
    review --> in_progress : Needs rework\n(drag back)
    open --> cancelled : Task cancelled
    in_progress --> cancelled : Task cancelled
    completed --> [*]
    cancelled --> [*]
```

**Kanban columns and their `TaskStatus` values:**

| Column Label | `TaskStatus` value |
|---|---|
| Open | `open` |
| Assigned | `assigned` |
| In Progress | `in_progress` |
| Review | `review` |
| Done | `completed` |

Dragging a card between columns calls `PATCH /api/tasks/[id]` with `{ status: newStatus }`.

---

### 8.3 Effort Logging & Timesheets

```mermaid
stateDiagram-v2
    direction LR
    [*] --> draft : Employee logs hours\n(POST /api/effort)
    draft --> draft : Employee edits hours\n(upsert on userId+taskId+date)
    draft --> submitted : Submit Week button\n(POST /api/effort/submit-week)
    submitted --> approved : Manager approves\n(PATCH /api/effort/[id]/approve)\nEmail + Notification + Audit
    submitted --> rejected : Manager rejects\n(PATCH /api/effort/[id]/reject)
    rejected --> draft : Employee re-logs corrected hours
    approved --> [*]
```

**Date restriction:** The API rejects effort log dates more than 2 days in the future. This is enforced both via the HTML `max` attribute on the date input and server-side in the POST handler.

**Weekly grid structure:** Effort is grouped into a Monday–Sunday grid. Each cell represents (task × day). Hours are upserted, so re-submitting the same day/task updates the existing record.

---

### 8.4 Skills Management

```mermaid
flowchart LR
    subgraph Sources["Skill Sources"]
        SELF["self\n(user adds manually)"]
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
        LIST["Skill List with\nproficiency bars"]
        ADD["Add Skill\n(inline form)"]
        UPDATE["Click proficiency level\n→ PATCH immediately"]
    end

    SELF -->|POST /api/users/skills| DB
    DB -->|GET /api/users/skills| UI
    UPDATE -->|PATCH /api/users/skills/[id]| DB
```

**Proficiency scale:**

| Level | Label |
|-------|-------|
| 1 | Beginner |
| 2 | Novice |
| 3 | Intermediate |
| 4 | Advanced |
| 5 | Expert |

---

### 8.5 Projects & Team Optimizer

The Projects page shows real-time computed health for each project:

| Health | Condition |
|--------|-----------|
| `on_track` | Actual progress ≥ expected progress − 15% |
| `at_risk` | Actual progress < expected progress − 15% |
| `delayed` | Past `endDate` and not completed |

The **AI Team Optimizer** (UI demo feature) suggests team compositions based on skill coverage, workload balance, and collaboration history. It is a client-side simulation with no backend dependency.

**New Project dialog** is available to managers/admins from the Projects page and calls `POST /api/projects`.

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
| `effort.approved` | `PATCH /api/effort/[id]/approve` |
| `effort.submitted` | Simulation (also written by manual submit) |
| `task.assigned` | Simulation |
| `task.status_changed` | Simulation |
| `user.created` | Seed data |
| `skill.added` | Seed data |

Viewable in Admin → Audit Logs tab (manager/admin only), filtered by entity type.

---

### 8.8 Career Path

The Career Path page (`/career`) uses real user data from `/api/auth/me`:

- **Current Position banner** — real role, department, skill count, computed skill score
- **Skill Gap Radar** — real proficiency levels vs role requirements
- **Skills Assessment** — gaps computed dynamically: `met = userProficiency >= required`
- **AI-Suggested Paths** — two curated target roles (static; no ML backend)
- **Learning Timeline** — 8-week roadmap (AI-generated label; static content)

---

## 9. Demo Simulation System

The simulation provides a scripted 25-event sequence that writes real data to the database, allowing stakeholders to see the platform in action without manual data entry.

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
        Event 3  : Alex Rivera approves Arjun Sharma
        Event 4  : Alex Rivera approves Zara Khan
        Event 7  : Alex Rivera approves Yuki Tanaka
    section Task Assignment
        Event 5  : Payment Gateway Integration → Arjun
        Event 8  : API Rate Limiting Module → Zara
        Event 12 : Mobile App Authentication → Yuki
    section Effort Logging
        Event 6  : Arjun logs 7h on Payment Gateway
        Event 10 : Zara logs 5h on API Rate Limiting
        Event 11 : Arjun submits week (draft → submitted)
        Event 13 : Alex approves Arjun's timesheet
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

Pages with live updates: **Overview**, **Tasks** (Kanban), **Team**, **Admin** (pending approvals + user list).

---

## 10. File Structure

```
skillforge/
├── prisma/
│   ├── schema.prisma              11-model schema with enums
│   ├── seed.ts                    Idempotent seed (6 demo users, skills, tasks, projects)
│   └── migrations/                SQL migration files
│
├── src/
│   ├── proxy.ts                   Next.js 16 route guard (replaces middleware.ts)
│   ├── types/index.ts             Shared TypeScript interfaces
│   ├── hooks/
│   │   └── useSimRefresh.ts       Simulation refresh hook
│   │
│   ├── lib/
│   │   ├── prisma.ts              PrismaClient singleton (pg driver adapter)
│   │   ├── session.ts             HMAC-SHA256 cookie auth
│   │   ├── email.ts               nodemailer wrapper + console fallback
│   │   ├── utils.ts               cn() helper
│   │   └── mock-data.ts           Legacy mock data (analytics/career fallback only)
│   │
│   ├── components/
│   │   ├── SimulationController.tsx   Floating demo simulation widget
│   │   ├── layout/
│   │   │   ├── Sidebar.tsx            Nav + real user from /api/auth/me + logout
│   │   │   └── Topbar.tsx             Search + live notifications + dark mode
│   │   └── ui/                        shadcn/ui components (button, badge, etc.)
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
│       │   ├── tasks/page.tsx         Kanban board · DnD · New Task dialog
│       │   ├── effort/page.tsx        Weekly grid · Quick Log · Submit Week · approvals
│       │   ├── team/page.tsx          Team cards · burnout bands · search · de-allocate
│       │   ├── admin/page.tsx         User management · pending approvals · audit logs
│       │   ├── reports/page.tsx       4-tab reports · CSV export
│       │   ├── projects/page.tsx      Project cards · health · New Project dialog
│       │   ├── skills/page.tsx        Skill radar · list · add/update · AI suggestions
│       │   ├── analytics/page.tsx     Workload · velocity · burnout · heatmap
│       │   └── career/page.tsx        Career paths · gap analysis · learning timeline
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
│           │       ├── approve/route.ts
│           │       ├── reject/route.ts
│           │       ├── deallocate/route.ts
│           │       └── allocate/route.ts
│           ├── tasks/
│           │   ├── route.ts
│           │   ├── reports/route.ts
│           │   └── [id]/route.ts
│           ├── effort/
│           │   ├── route.ts
│           │   ├── submit-week/route.ts
│           │   ├── pending/route.ts
│           │   └── [id]/
│           │       ├── approve/route.ts
│           │       └── reject/route.ts
│           ├── projects/
│           │   ├── route.ts
│           │   └── [id]/route.ts
│           ├── skills/route.ts
│           ├── analytics/route.ts
│           ├── notifications/route.ts
│           ├── audit/route.ts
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

## 11. Environment Setup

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

## 12. Running the Application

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

## 13. Demo Credentials

### Pre-seeded Accounts (password: `demo1234`)

| Email | Role | Access |
|-------|------|--------|
| `admin@skillforge.io` | Admin | Full system access |
| `alex.rivera@skillforge.io` | Manager | Approve registrations · manage team · approve timesheets |
| `sarah.chen@skillforge.io` | Employee | Log effort · view tasks · manage skills |
| `marcus.johnson@skillforge.io` | Employee | Log effort · view tasks (high burnout risk in seed data) |
| `priya.patel@skillforge.io` | Employee | Log effort · view tasks |
| `david.kim@skillforge.io` | Employee | Log effort · view tasks |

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

## 14. Craft Analyser Compliance

The Craft Analyser (CA) is the workforce task management specification this application is built against. All 23 requirements are fully implemented.

| # | CA Requirement | Implementation | Status |
|---|---------------|----------------|--------|
| 1 | Employee login with real credentials | bcryptjs verification · HMAC-SHA256 session cookie | ✅ |
| 2 | Registration with manager selection | 3-step form · Step 3 fetches `/api/users/managers` | ✅ |
| 3 | Account pending approval after registration | `isActive: false` on register · "Pending Approval" screen | ✅ |
| 4 | Manager notified on new registration | `registrationPendingEmail` via nodemailer | ✅ |
| 5 | Manager approves/rejects new employees | Admin → Pending Approvals tab · Approve/Reject buttons | ✅ |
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
| Career path planning with gap analysis | `/career` |
| Project management with health scoring | `/projects` · `/api/projects` |
| Real-time analytics (workload, velocity, burnout trends, skill heatmap) | `/analytics` · `/api/analytics` |
| In-app notification system | Topbar bell · `/api/notifications` |
| Audit trail for key actions | Admin → Audit Logs · `/api/audit` |
| Demo simulation system (25 events, speed controls) | `SimulationController` · `/api/simulate` |

---

## 15. Development History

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

### Key Bug Fixes
- Prisma `Decimal` → JSON string: `hours` returned as `"4"` not `4`, causing `.toFixed()` errors — fixed with `Number()` parsing in effort and overview pages
- Reports page: `/api/tasks/reports` returns `counts` as a plain object — fixed `getCount()` to use `counts[status]` instead of `.find()`
- Sidebar TypeScript: `navItems` type lacked `badge?` property — added explicit interface type
- nodemailer types: installed `@types/nodemailer` to resolve missing module declaration
