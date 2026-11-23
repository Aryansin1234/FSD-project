# SkillForge — Full System Documentation

## Table of Contents

1. [Project Overview](#1-project-overview)
2. [Technology Stack](#2-technology-stack)
3. [What Was There Originally](#3-what-was-there-originally)
4. [What Was Built & Added](#4-what-was-built--added)
5. [System Architecture](#5-system-architecture)
6. [Database Schema](#6-database-schema)
7. [API Reference](#7-api-reference)
8. [Feature Walkthroughs](#8-feature-walkthroughs)
9. [File Structure](#9-file-structure)
10. [Environment Setup](#10-environment-setup)
11. [Running the Application](#11-running-the-application)
12. [Demo Credentials](#12-demo-credentials)
13. [Craft Analyser Compliance](#13-craft-analyser-compliance)

---

## 1. Project Overview

**SkillForge** is a full-stack workforce skills management platform designed to help organisations manage employees, track task assignments, capture work effort (timesheets), and monitor team health through burnout risk scoring.

The application implements the **Craft Analyser (CA)** standard — a workforce task management system specification that defines requirements for employee onboarding, task lifecycle management, effort capture with manager approval, and reporting.

### Who Uses It

| Role | Responsibilities |
|---|---|
| **Employee** | Register, log effort, view assigned tasks, submit weekly timesheets |
| **Manager** | Approve registrations, create & assign tasks, approve timesheets, manage team |
| **Admin** | Full system access — all manager capabilities plus user management |

---

## 2. Technology Stack

| Layer | Technology |
|---|---|
| Framework | Next.js 16.3.6 (App Router, Turbopack) |
| Language | TypeScript |
| Database | PostgreSQL (via Homebrew on macOS) |
| ORM | Prisma 6.x |
| Auth | Custom HMAC-SHA256 signed cookies (Node.js `crypto`) |
| Password Hashing | bcryptjs |
| Email | nodemailer (console fallback in dev) |
| UI Components | Tailwind CSS, shadcn/ui, Radix UI |
| Charts | Recharts |
| Drag & Drop | DnD Kit |
| Runtime | Node.js |

> **Next.js 16 Breaking Change:** `middleware.ts` is deprecated and renamed to `proxy.ts`. The exported function must be named `proxy` (not `middleware`). This project uses `src/proxy.ts` accordingly.

---

## 3. What Was There Originally

When the project was first created it was a **UI prototype only** — every page used hardcoded mock data. No real backend existed.

### Original State

- All pages were `'use client'` React components importing from `src/lib/mock-data.ts`
- Login was faked with a `setTimeout` → redirect (no real credentials checked)
- Register form had no manager selection and no pending approval flow
- Tasks page showed static Kanban cards with no API
- Effort page showed a static weekly grid with no logging capability
- Team page showed mock team members with no search or de-allocation
- Admin page had no pending approvals — only static user lists
- No session management of any kind
- No API routes existed (`src/app/api/` did not exist)
- No email functionality
- No reports page

### Original Files (UI only)

```
src/app/(auth)/login/page.tsx         — fake login (setTimeout)
src/app/(auth)/register/page.tsx      — 2-step form, no manager selection
src/app/(dashboard)/overview/page.tsx — mock data dashboard
src/app/(dashboard)/tasks/page.tsx    — static Kanban, no API
src/app/(dashboard)/effort/page.tsx   — static timesheet grid
src/app/(dashboard)/team/page.tsx     — mock team list
src/app/(dashboard)/admin/page.tsx    — static admin panel
src/components/layout/Sidebar.tsx     — mock user hardcoded at bottom
src/lib/mock-data.ts                  — all fake data
```

---

## 4. What Was Built & Added

### New Files Created

#### Authentication & Session
| File | Purpose |
|---|---|
| `src/lib/session.ts` | HMAC-SHA256 signed cookie session management |
| `src/lib/email.ts` | nodemailer email wrapper with console fallback |
| `src/proxy.ts` | Next.js 16 route protection (replaces middleware.ts) |

#### API Routes
| Route | Method | Purpose |
|---|---|---|
| `/api/auth/login` | POST | Validate credentials, create session cookie |
| `/api/auth/logout` | POST | Destroy session cookie |
| `/api/auth/register` | POST | Create user (inactive), notify manager |
| `/api/auth/me` | GET | Return current user from session |
| `/api/users` | GET | List users with search & managerId filter |
| `/api/users/managers` | GET | List all managers/admins |
| `/api/users/pending` | GET | List inactive (unapproved) users |
| `/api/users/[id]/approve` | POST | Activate user, send approval email |
| `/api/users/[id]/reject` | POST | Delete pending user |
| `/api/users/[id]/deallocate` | POST | Remove employee from manager's team |
| `/api/tasks` | GET, POST | List/create tasks |
| `/api/tasks/[id]` | PATCH, DELETE | Update/delete a task |
| `/api/tasks/reports` | GET | Task counts by status + overdue list |
| `/api/effort` | GET, POST | List/upsert effort logs |
| `/api/effort/submit-week` | POST | Submit all draft logs for a week |
| `/api/effort/pending` | GET | Manager view of submitted logs |
| `/api/effort/[id]/approve` | PATCH | Approve an effort log |
| `/api/effort/[id]/reject` | PATCH | Reject an effort log |
| `/api/projects` | GET | List all projects |
| `/api/skills` | GET | List all active skills |

#### New Pages
| File | Purpose |
|---|---|
| `src/app/(dashboard)/reports/page.tsx` | Task reports with Pending/Open/Closed/Overdue tabs + CSV export |

### Modified Files

| File | What Changed |
|---|---|
| `src/app/(auth)/login/page.tsx` | Real `fetch('/api/auth/login')`, error display, demo account quick-select buttons |
| `src/app/(auth)/register/page.tsx` | Added Step 3 manager selection dropdown, pending approval screen on success |
| `src/app/(dashboard)/admin/page.tsx` | Added Pending Approvals tab with Approve/Reject buttons, real user list |
| `src/app/(dashboard)/effort/page.tsx` | Real effort API, date restriction (today+2), Submit Week button, manager approval section |
| `src/app/(dashboard)/overview/page.tsx` | Real user/task/effort data from API, removed mock-data dependency |
| `src/app/(dashboard)/tasks/page.tsx` | Real Kanban from API, New Task dialog (managers), Assign dialog, drag-to-update status |
| `src/app/(dashboard)/team/page.tsx` | Real team data, employee search, De-allocate button per member |
| `src/components/layout/Sidebar.tsx` | Real user fetched from `/api/auth/me`, Reports link added, Logout button |
| `package.json` | Added `nodemailer`, `@types/nodemailer` |

---

## 5. System Architecture

```
Browser
  │
  ├── src/proxy.ts          ← Route protection (Next.js 16 "proxy")
  │     Checks sf_session cookie → redirects to /login if missing/invalid
  │
  ├── src/app/(auth)/       ← Public pages (login, register)
  │
  ├── src/app/(dashboard)/  ← Protected pages
  │     Client components → fetch() → API routes
  │
  └── src/app/api/          ← API route handlers
        │
        ├── src/lib/session.ts   ← Read/write HMAC-signed cookies
        ├── src/lib/email.ts     ← Send emails (nodemailer / console)
        └── src/lib/prisma.ts    ← Prisma client singleton → PostgreSQL
```

### Session Flow

1. User logs in → `POST /api/auth/login`
2. Server verifies password with bcrypt
3. Server creates payload `{ userId, role, exp }`, signs it with HMAC-SHA256 using `SESSION_SECRET`
4. Signed cookie `sf_session` set as httpOnly, 7-day expiry
5. Every subsequent request → `proxy.ts` reads and verifies the cookie
6. Invalid/missing cookie → 307 redirect to `/login`

---

## 6. Database Schema

### Tables (via Prisma migrations)

| Table | Key Fields |
|---|---|
| `users` | id, email, passwordHash, firstName, lastName, role, isActive, managerId, departmentId |
| `departments` | id, name |
| `tasks` | id, title, status, priority, deadline, projectId, assignedToId, createdById |
| `projects` | id, name, status |
| `effort_logs` | id, userId, taskId, date, hours (Decimal), notes, status, approvedById |
| `skills` | id, name, category, isActive |
| `user_skills` | userId, skillId, proficiency |
| `task_required_skills` | taskId, skillId |
| `burnout_snapshots` | userId, riskScore, riskBand, createdAt |
| `audit_logs` | id, userId, action, entityType, entityId, createdAt |
| `notifications` | id, userId, type, message, read |

### Effort Log Status Flow

```
draft → submitted → approved
                 → rejected → (employee re-submits)
```

### User Activation Flow

```
register (isActive: false) → manager approves → isActive: true → can login
                           → manager rejects  → record deleted
```

---

## 7. API Reference

### Authentication

#### `POST /api/auth/login`
```json
Request:  { "email": "user@example.com", "password": "demo1234" }
Response: { "id": "...", "firstName": "...", "lastName": "...", "email": "...", "role": "..." }
Errors:   401 Invalid credentials | 403 Account not yet approved
```

#### `POST /api/auth/register`
```json
Request:  { "email", "password", "firstName", "lastName", "role", "managerId" }
Response: { "pending": true, "userId": "..." }
```

#### `POST /api/auth/logout`
```
Clears sf_session cookie. Redirect to /login.
```

#### `GET /api/auth/me`
```json
Response: Full user object with department, manager, skills, burnoutSnapshots
```

### Users

#### `GET /api/users?search=&managerId=`
Returns active users. `managerId` filters to a manager's direct reports. `search` filters by name/email.

#### `GET /api/users/pending`
Returns users where `isActive = false`. Manager/Admin only.

#### `POST /api/users/[id]/approve`
Sets `isActive = true`. Sends approval email. Returns `{ ok: true }`.

#### `POST /api/users/[id]/deallocate`
Sets `managerId = null`. Returns `{ ok: true }`.

### Tasks

#### `GET /api/tasks?status=&assignedTo=&projectId=`
Returns tasks with optional filters. Includes project, assignedTo, requiredSkills.

#### `POST /api/tasks`
```json
Request: { "title", "description", "projectId", "priority", "deadline", "assignedToId", "requiredSkillIds": [] }
```
Sends `taskAssignedEmail` if assignedToId provided.

#### `PATCH /api/tasks/[id]`
```json
Request: any subset of { "status", "assignedToId", "title", "priority", "deadline" }
```

#### `GET /api/tasks/reports`
```json
Response: {
  "counts": { "open": 3, "in_progress": 2, "review": 1, "completed": 5, "cancelled": 0 },
  "overdue": [ ...task objects... ]
}
```

### Effort

#### `GET /api/effort?userId=&weekStart=YYYY-MM-DD`
Returns effort logs for a user for the given week.

#### `POST /api/effort`
```json
Request: { "taskId", "date": "YYYY-MM-DD", "hours": 4, "notes": "..." }
```
Uses Prisma `upsert` on (userId, taskId, date). Rejects dates more than 2 days in the future.

#### `POST /api/effort/submit-week`
```json
Request: { "weekStart": "YYYY-MM-DD" }
Response: { "submitted": 3 }
```
Sets all `draft` logs for the week to `submitted`.

#### `GET /api/effort/pending`
Returns all `submitted` logs from the manager's direct reports. Manager only.

#### `PATCH /api/effort/[id]/approve`
Sets status to `approved`. Sends `effortApprovedEmail`. Manager only.

#### `PATCH /api/effort/[id]/reject`
Sets status to `rejected`. Manager only.

---

## 8. Feature Walkthroughs

### Registration & Approval Flow

1. Employee visits `/register`
2. Fills in personal info (Step 1), work details/role (Step 2), selects manager (Step 3)
3. Account created with `isActive: false`
4. Manager receives email notification
5. Manager goes to Admin → Pending Approvals → clicks Approve
6. Employee's account becomes active (`isActive: true`)
7. Employee receives approval email
8. Employee can now log in

### Task Lifecycle

1. Manager creates task via **+ New Task** on `/tasks`
2. Task appears in **Todo** column
3. Manager assigns to employee (or uses Assign button on card)
4. Employee receives email notification
5. Employee drags card to **In Progress**
6. Employee drags to **Review** when done
7. Manager moves to **Completed**

### Timesheet Submission & Approval

1. Employee goes to `/effort`
2. Selects task, enters hours (max date = today + 2 days), clicks **Log Effort**
3. Hours appear in the weekly grid
4. At end of week: clicks **Submit Week** — all draft entries become `submitted`
5. Manager goes to `/effort` — sees **Pending Timesheet Approvals** banner
6. Manager clicks **Approve** on each entry
7. Employee's entries change to `approved` status
8. Employee receives approval email

### Employee De-allocation

1. Manager goes to `/team`
2. Finds the employee (or uses search)
3. Clicks **Remove** button
4. Confirms dialog
5. Employee's `managerId` is set to null — they no longer appear in this manager's team

---

## 9. File Structure

```
FSD-project/
├── prisma/
│   ├── schema.prisma          Database schema
│   ├── seed.ts                Seed data (6 demo users, tasks, projects)
│   └── migrations/            SQL migration files
│
├── src/
│   ├── proxy.ts               Route protection (Next.js 16)
│   │
│   ├── app/
│   │   ├── (auth)/
│   │   │   ├── login/page.tsx
│   │   │   └── register/page.tsx
│   │   │
│   │   ├── (dashboard)/
│   │   │   ├── layout.tsx
│   │   │   ├── overview/page.tsx
│   │   │   ├── tasks/page.tsx
│   │   │   ├── effort/page.tsx
│   │   │   ├── team/page.tsx
│   │   │   ├── admin/page.tsx
│   │   │   ├── reports/page.tsx       ← NEW
│   │   │   ├── projects/page.tsx
│   │   │   ├── skills/page.tsx
│   │   │   ├── analytics/page.tsx
│   │   │   └── career/page.tsx
│   │   │
│   │   └── api/                       ← NEW (entire directory)
│   │       ├── auth/
│   │       │   ├── login/route.ts
│   │       │   ├── logout/route.ts
│   │       │   ├── register/route.ts
│   │       │   └── me/route.ts
│   │       ├── users/
│   │       │   ├── route.ts
│   │       │   ├── managers/route.ts
│   │       │   ├── pending/route.ts
│   │       │   └── [id]/
│   │       │       ├── approve/route.ts
│   │       │       ├── reject/route.ts
│   │       │       └── deallocate/route.ts
│   │       ├── tasks/
│   │       │   ├── route.ts
│   │       │   ├── reports/route.ts
│   │       │   └── [id]/route.ts
│   │       ├── effort/
│   │       │   ├── route.ts
│   │       │   ├── submit-week/route.ts
│   │       │   ├── pending/route.ts
│   │       │   └── [id]/
│   │       │       ├── approve/route.ts
│   │       │       └── reject/route.ts
│   │       ├── projects/route.ts
│   │       └── skills/route.ts
│   │
│   ├── lib/
│   │   ├── session.ts                 ← NEW
│   │   ├── email.ts                   ← NEW
│   │   ├── prisma.ts
│   │   ├── mock-data.ts
│   │   └── utils.ts
│   │
│   └── components/
│       ├── layout/
│       │   ├── Sidebar.tsx            ← MODIFIED
│       │   └── Topbar.tsx
│       └── ui/                        shadcn/ui components
│
├── .env                               DATABASE_URL, SESSION_SECRET, EMAIL_*
├── package.json
├── next.config.ts
└── tsconfig.json
```

---

## 10. Environment Setup

Create a `.env` file in the project root:

```env
DATABASE_URL="postgresql://YOUR_USERNAME@127.0.0.1:5432/skillforge"
NODE_ENV="development"

# Session (must be at least 32 characters)
SESSION_SECRET="skillforge_session_secret_key_32chars"

# Email (leave blank to use console.log fallback in dev)
EMAIL_HOST=""
EMAIL_PORT="587"
EMAIL_USER=""
EMAIL_PASS=""
EMAIL_FROM="SkillForge <noreply@skillforge.io>"
```

### Database Setup (macOS with Homebrew PostgreSQL)

```bash
# Start PostgreSQL
brew services start postgresql@16

# Create the database
createdb skillforge

# Run migrations
export DATABASE_URL="postgresql://$(whoami)@127.0.0.1:5432/skillforge"
./node_modules/.bin/prisma migrate deploy

# Seed demo data
./node_modules/.bin/prisma db seed
```

---

## 11. Running the Application

```bash
# Install dependencies
npm install

# Start the development server
export DATABASE_URL="postgresql://$(whoami)@127.0.0.1:5432/skillforge"
npm run dev
```

Application available at: **http://localhost:3000**

---

## 12. Demo Credentials

All demo accounts use the password: **`demo1234`**

| Email | Role | Access Level |
|---|---|---|
| `admin@skillforge.io` | Admin | Full access — all features |
| `alex.rivera@skillforge.io` | Manager | Approve registrations, manage team, approve timesheets |
| `sarah.chen@skillforge.io` | Employee | Log effort, view tasks |
| `marcus.johnson@skillforge.io` | Employee | Log effort, view tasks |
| `priya.patel@skillforge.io` | Employee | Log effort, view tasks |
| `david.kim@skillforge.io` | Employee | Log effort, view tasks |

---

## 13. Craft Analyser Compliance

The Craft Analyser (CA) is a workforce task management standard. The following table shows how every CA requirement is implemented in this application.

| CA Requirement | Implementation | Status |
|---|---|---|
| Employee login with real credentials | bcryptjs password verification, HMAC-SHA256 session cookie | ✅ |
| Registration with manager selection | 3-step register form, Step 3 fetches manager list from `/api/users/managers` | ✅ |
| Account pending approval after registration | `isActive: false` on register, "Pending Approval" screen shown | ✅ |
| Manager notified on new registration | `registrationPendingEmail` sent to manager via nodemailer | ✅ |
| Manager approves/rejects new employees | Admin → Pending Approvals tab, Approve/Reject buttons | ✅ |
| Employee notified on approval | `registrationApprovedEmail` sent on approval | ✅ |
| Task define & allocate | Manager creates tasks via New Task dialog, assigns to employee | ✅ |
| Employee notified on task assignment | `taskAssignedEmail` sent when task is assigned | ✅ |
| Task status lifecycle (Todo → In Progress → Review → Done) | Kanban drag-and-drop calls `PATCH /api/tasks/[id]` | ✅ |
| Effort capture (hours per task per day) | Quick Log form on `/effort`, upsert by (userId, taskId, date) | ✅ |
| Effort date restriction (max today + 2 days) | HTML `max` attribute + server-side validation in API | ✅ |
| Weekly timesheet submission | Submit Week button calls `/api/effort/submit-week` | ✅ |
| Manager approval of effort/timesheets | Pending Approvals section on manager's `/effort` page | ✅ |
| Employee notified on effort approval | `effortApprovedEmail` sent on approval | ✅ |
| Employee de-allocation | Team page → Remove button → `POST /api/users/[id]/deallocate` | ✅ |
| Employee search | Search input on Team page filters via `/api/users?search=` | ✅ |
| Reports: Pending tasks | Reports page → Pending tab (todo status) | ✅ |
| Reports: Open tasks | Reports page → Open tab (in_progress status) | ✅ |
| Reports: Closed tasks | Reports page → Closed tab (completed status) | ✅ |
| Reports: Overdue tasks | Reports page → Overdue tab (deadline past, not completed) | ✅ |
| CSV export of reports | Export CSV button on Reports page | ✅ |
| Route protection (unauthenticated redirect) | `src/proxy.ts` — Next.js 16 proxy redirects to `/login` | ✅ |
| Burnout risk monitoring | Burnout snapshots displayed on Team page with Low/Medium/High/Critical bands | ✅ |

**All 23 Craft Analyser requirements: fully implemented.**

---

## Development Process Summary

### Phase 1 — Analysis
- Reviewed existing codebase: identified it was a pure UI prototype with no backend
- Compared against Craft Analyser requirements
- Found ~60% gap: no real auth, no approval flow, no email, no reports, no effort date restriction

### Phase 2 — Infrastructure
- Installed `nodemailer` for email
- Created `src/lib/session.ts` — HMAC-SHA256 signed cookie auth (no NextAuth dependency)
- Created `src/lib/email.ts` — nodemailer wrapper with console fallback
- Created `src/proxy.ts` — Next.js 16 route protection (discovered `middleware.ts` is deprecated in v16)
- Configured `.env` with `SESSION_SECRET` and `EMAIL_*` variables

### Phase 3 — API Layer
- Built 22 API route handlers under `src/app/api/`
- Covered: auth, users, tasks, effort, projects, skills
- Used Prisma `upsert` for effort logs (idempotent re-logging same day/task)

### Phase 4 — UI Rewrites
- Rewrote all dashboard pages to fetch from real API instead of mock data
- Replaced fake login with real credential verification
- Added 3-step register form with manager selection
- Added Reports page (new) with 4 tabs and CSV export
- Updated Sidebar with real user data, Reports link, and logout button

### Phase 5 — Bug Fixes
- Fixed Prisma `Decimal` → JSON string conversion: `hours` returned as `"4"` not `4`, causing `.toFixed()` to fail. Fixed by parsing with `Number()` after fetch in effort and overview pages.
- Fixed Reports page: `/api/tasks/reports` returns `counts` as a plain object not an array — updated `getCount()` to use `counts[status]` instead of `.find()`
