'use client';

import Link from 'next/link';
import { useState, useEffect } from 'react';
import {
  BarChart3, Users, TrendingUp, Shield, Clock,
  ChevronRight, ArrowRight, CheckCircle2, Zap,
  Target, Activity, Award, Brain, FolderKanban,
} from 'lucide-react';
import { cn } from '@/lib/utils';

// ── Data ─────────────────────────────────────────────────────────────────────

const features = [
  {
    icon: Target,
    title: 'Task Lifecycle Management',
    description: 'Create tasks, assign to the right person, track through open → in progress → review → done with a live Kanban board.',
    metric: 'Full drag-and-drop Kanban',
    accent: '#6366f1',
  },
  {
    icon: Clock,
    title: 'Effort Logging & Timesheets',
    description: 'Employees log daily hours per task. Weekly submit + manager approval flow with email notifications at every step.',
    metric: 'Date-restricted logging',
    accent: '#10b981',
  },
  {
    icon: Zap,
    title: 'Live Skill Profiles',
    description: 'Every employee maintains a verified skill profile with proficiency levels. Peer endorsements and skill gap heatmaps for the whole team.',
    metric: '5-level proficiency scale',
    accent: '#f59e0b',
  },
  {
    icon: Activity,
    title: 'Burnout Risk Monitoring',
    description: 'Weekly burnout snapshots per employee — Low / Medium / High / Critical bands. Trend charts surface risk early before it becomes a problem.',
    metric: '4-band risk model',
    accent: '#ef4444',
  },
  {
    icon: BarChart3,
    title: 'Analytics & Reports',
    description: 'Real workload distribution, task velocity charts, skill heatmaps across the team. 4-tab reports with one-click CSV export.',
    metric: 'Live DB-backed analytics',
    accent: '#8b5cf6',
  },
  {
    icon: Award,
    title: 'Career Path Planning',
    description: 'Employees see personalised career paths based on their real skill levels. Gap visualisation and AI-generated learning timelines.',
    metric: 'Radar + gap analysis',
    accent: '#06b6d4',
  },
];

const stats = [
  { value: '29', suffix: '', label: 'API endpoints' },
  { value: '11', suffix: '', label: 'DB tables' },
  { value: '23', suffix: '/23', label: 'CA requirements' },
  { value: '25', suffix: '', label: 'Simulation events' },
];

const steps = [
  { n: '01', title: 'Register & get approved', body: 'Employees sign up with a 3-step form and choose their manager. Managers approve from the Admin panel before anyone can log in.' },
  { n: '02', title: 'Get tasks & log effort', body: 'Managers create and assign tasks. Employees drag cards through the Kanban board and log daily effort. Managers approve timesheets weekly.' },
  { n: '03', title: 'Track health & grow', body: 'Burnout risk is scored each week. Skills are updated after every task. Analytics and career paths surface what to do next.' },
];

const roles = [
  { label: 'Employee', icon: '👤', color: 'border-blue-500/30 bg-blue-500/5', text: 'text-blue-400', items: ['Log effort daily', 'Manage your skills', 'Track career path', 'View your tasks'] },
  { label: 'Manager', icon: '👔', color: 'border-indigo-500/30 bg-indigo-500/5', text: 'text-indigo-400', items: ['Approve registrations', 'Create & assign tasks', 'Approve timesheets', 'Monitor team health'] },
  { label: 'Admin', icon: '🛡️', color: 'border-emerald-500/30 bg-emerald-500/5', text: 'text-emerald-400', items: ['Full system access', 'Audit log viewer', 'User management', 'All manager features'] },
];

// ── Components ────────────────────────────────────────────────────────────────

function NavLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <a href={href}
      className="text-sm text-white/50 hover:text-white transition-colors duration-200">
      {children}
    </a>
  );
}

function DashboardPreview() {
  return (
    <div className="rounded-2xl overflow-hidden border border-white/8 shadow-[0_32px_80px_rgba(0,0,0,0.6)]"
      style={{ background: 'rgba(10,10,18,0.9)' }}>
      {/* Browser chrome */}
      <div className="flex items-center gap-2 px-4 py-3 border-b border-white/6"
        style={{ background: 'rgba(255,255,255,0.025)' }}>
        <div className="flex gap-1.5">
          <div className="w-3 h-3 rounded-full bg-red-500/70" />
          <div className="w-3 h-3 rounded-full bg-amber-400/70" />
          <div className="w-3 h-3 rounded-full bg-emerald-500/70" />
        </div>
        <div className="flex-1 mx-4 h-6 rounded-md flex items-center justify-center text-[11px] text-white/25 border border-white/8"
          style={{ background: 'rgba(0,0,0,0.3)' }}>
          app.skillforge.io/overview
        </div>
      </div>

      {/* App shell */}
      <div className="flex h-[340px] overflow-hidden">
        {/* Sidebar strip */}
        <div className="w-14 flex-shrink-0 border-r border-white/6 py-4 flex flex-col items-center gap-3"
          style={{ background: 'rgba(5,5,12,0.9)' }}>
          <div className="w-7 h-7 rounded-lg flex items-center justify-center mb-2"
            style={{ background: 'linear-gradient(135deg,#6366f1,#8b5cf6)' }}>
            <div className="w-3 h-3 rounded-sm bg-white/80" />
          </div>
          {[BarChart3, FolderKanban, Clock, Users, Shield].map((Icon, i) => (
            <div key={i} className={cn('w-8 h-8 rounded-lg flex items-center justify-center transition-colors',
              i === 0 ? 'bg-indigo-500/20' : 'hover:bg-white/5')}>
              <Icon className={cn('w-3.5 h-3.5', i === 0 ? 'text-indigo-400' : 'text-white/25')} />
            </div>
          ))}
        </div>

        {/* Main content */}
        <div className="flex-1 p-5 overflow-hidden" style={{ background: 'rgba(8,8,16,0.95)' }}>
          {/* Page heading */}
          <div className="flex items-center justify-between mb-5">
            <div>
              <div className="text-white/80 text-sm font-semibold">Overview</div>
              <div className="text-white/30 text-[11px]">Monday, 23 Nov 2026</div>
            </div>
            <div className="flex items-center gap-1.5">
              <div className="w-6 h-6 rounded-full bg-indigo-500/20 flex items-center justify-center">
                <div className="w-2 h-2 rounded-full bg-indigo-400" />
              </div>
              <div className="text-[11px] text-white/40">Aryan Singh</div>
            </div>
          </div>

          {/* Stats row */}
          <div className="grid grid-cols-3 gap-3 mb-4">
            {[
              { l: 'Active Tasks', v: '5', c: '#6366f1' },
              { l: 'Hours This Week', v: '38h', c: '#10b981' },
              { l: 'Skill Score', v: '78', c: '#f59e0b' },
            ].map(s => (
              <div key={s.l} className="rounded-xl p-3 border border-white/5"
                style={{ background: 'rgba(255,255,255,0.025)' }}>
                <div className="text-white/35 text-[10px] mb-1.5">{s.l}</div>
                <div className="text-lg font-bold" style={{ color: s.c }}>{s.v}</div>
              </div>
            ))}
          </div>

          {/* Two panels */}
          <div className="grid grid-cols-5 gap-3">
            {/* Burnout cards */}
            <div className="col-span-2 rounded-xl p-3 border border-white/5"
              style={{ background: 'rgba(255,255,255,0.02)' }}>
              <div className="text-white/35 text-[10px] mb-2.5">Team Health</div>
              <div className="space-y-2">
                {[
                  { n: 'Sarah C.', v: 28, c: '#10b981', b: 'Low' },
                  { n: 'Marcus J.', v: 82, c: '#ef4444', b: 'Critical' },
                  { n: 'Priya P.', v: 15, c: '#10b981', b: 'Low' },
                ].map(m => (
                  <div key={m.n} className="flex items-center gap-2">
                    <div className="w-4 h-4 rounded-full flex-shrink-0 flex items-center justify-center text-[7px] font-bold text-white"
                      style={{ background: m.c + '50', color: m.c }}>{m.n[0]}</div>
                    <div className="flex-1 min-w-0">
                      <div className="text-[10px] text-white/50 truncate">{m.n}</div>
                      <div className="h-1 rounded-full mt-0.5" style={{ background: 'rgba(255,255,255,0.08)' }}>
                        <div className="h-full rounded-full" style={{ width: `${m.v}%`, background: m.c }} />
                      </div>
                    </div>
                    <div className="text-[9px] font-medium flex-shrink-0" style={{ color: m.c }}>{m.b}</div>
                  </div>
                ))}
              </div>
            </div>

            {/* Kanban preview */}
            <div className="col-span-3 rounded-xl p-3 border border-white/5"
              style={{ background: 'rgba(255,255,255,0.02)' }}>
              <div className="text-white/35 text-[10px] mb-2.5">Task Board</div>
              <div className="grid grid-cols-3 gap-1.5 h-28 overflow-hidden">
                {[
                  { col: 'Open', color: '#6b7280', tasks: ['Deploy staging env', 'Code review PR#47'] },
                  { col: 'In Progress', color: '#6366f1', tasks: ['Payment gateway API', 'DB optimisation'] },
                  { col: 'Review', color: '#f59e0b', tasks: ['Skill radar chart'] },
                ].map(col => (
                  <div key={col.col}>
                    <div className="text-[9px] font-semibold mb-1.5 flex items-center gap-1" style={{ color: col.color }}>
                      <div className="w-1.5 h-1.5 rounded-full" style={{ background: col.color }} />
                      {col.col}
                    </div>
                    <div className="space-y-1">
                      {col.tasks.map(t => (
                        <div key={t} className="p-1.5 rounded-lg border border-white/5 text-[9px] text-white/45 leading-tight"
                          style={{ background: 'rgba(255,255,255,0.03)' }}>
                          {t}
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

// ── Page ──────────────────────────────────────────────────────────────────────

export default function LandingPage() {
  const [mounted, setMounted] = useState(false);
  useEffect(() => { setMounted(true); }, []);

  return (
    <div className="min-h-screen text-white overflow-x-hidden"
      style={{ background: '#060810', fontFamily: 'var(--font-sans, sans-serif)' }}>

      {/* ── Grid + noise background ───────────────────────────────────────── */}
      <div className="fixed inset-0 pointer-events-none select-none" style={{ zIndex: 0 }}>
        {/* Grid lines */}
        <div className="absolute inset-0" style={{
          backgroundImage: 'linear-gradient(rgba(255,255,255,0.025) 1px,transparent 1px),linear-gradient(90deg,rgba(255,255,255,0.025) 1px,transparent 1px)',
          backgroundSize: '72px 72px',
        }} />
        {/* Gradient orbs */}
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[900px] h-[500px] rounded-full opacity-30 blur-[120px]"
          style={{ background: 'radial-gradient(ellipse,#4f46e5 0%,#7c3aed 40%,transparent 70%)' }} />
        <div className="absolute top-[60vh] right-0 w-[500px] h-[500px] rounded-full opacity-15 blur-[100px]"
          style={{ background: 'radial-gradient(circle,#0ea5e9,transparent)' }} />
        <div className="absolute top-[120vh] left-0 w-[400px] h-[400px] rounded-full opacity-10 blur-[100px]"
          style={{ background: 'radial-gradient(circle,#8b5cf6,transparent)' }} />
      </div>

      {/* ── Navbar ─────────────────────────────────────────────────────────── */}
      <nav className="fixed top-0 left-0 right-0 z-50 h-16 flex items-center justify-between px-6 md:px-10 border-b border-white/5"
        style={{ background: 'rgba(6,8,16,0.75)', backdropFilter: 'blur(20px)' }}>

        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-xl flex items-center justify-center flex-shrink-0"
            style={{ background: 'linear-gradient(135deg,#6366f1,#8b5cf6)' }}>
            <svg viewBox="0 0 24 24" fill="none" className="w-4 h-4">
              <path d="M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </div>
          <span className="text-base font-bold tracking-tight">SkillForge</span>
        </div>

        <div className="hidden md:flex items-center gap-8">
          <NavLink href="#features">Features</NavLink>
          <NavLink href="#how-it-works">How it works</NavLink>
          <NavLink href="#roles">Roles</NavLink>
        </div>

        <div className="flex items-center gap-2">
          <Link href="/login">
            <button className="hidden sm:block text-sm text-white/60 hover:text-white px-4 py-2 rounded-lg hover:bg-white/5 transition-all">
              Sign in
            </button>
          </Link>
          <Link href="/login">
            <button className="text-sm font-semibold text-white px-4 py-2 rounded-lg transition-all hover:opacity-90 active:scale-95"
              style={{ background: 'linear-gradient(135deg,#6366f1,#7c3aed)' }}>
              Launch app →
            </button>
          </Link>
        </div>
      </nav>

      {/* ── Hero ───────────────────────────────────────────────────────────── */}
      <section className="relative pt-40 pb-24 px-6 text-center" style={{ zIndex: 1 }}>
        {/* Eyebrow */}
        <div className={cn(
          'inline-flex items-center gap-2.5 px-4 py-2 rounded-full border border-white/10 mb-8 transition-all duration-700',
          mounted ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-2'
        )} style={{ background: 'rgba(99,102,241,0.08)' }}>
          <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse flex-shrink-0" />
          <span className="text-sm text-white/60 font-medium">Workforce Skills Management Platform</span>
        </div>

        {/* Headline */}
        <h1 className={cn(
          'text-5xl sm:text-6xl md:text-[80px] font-extrabold leading-[1.05] tracking-tight mb-6 transition-all duration-700 delay-75',
          mounted ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-4'
        )}>
          <span className="text-white">Every person.</span>
          <br />
          <span style={{
            background: 'linear-gradient(135deg,#818cf8 0%,#a78bfa 50%,#c084fc 100%)',
            WebkitBackgroundClip: 'text',
            WebkitTextFillColor: 'transparent',
            backgroundClip: 'text',
          }}>
            Right task.
          </span>
          <br />
          <span className="text-white">Every time.</span>
        </h1>

        {/* Subtext */}
        <p className={cn(
          'text-lg md:text-xl text-white/45 max-w-xl mx-auto mb-10 leading-relaxed transition-all duration-700 delay-150',
          mounted ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-4'
        )}>
          Manage your workforce with real-time skills tracking, task assignment,
          effort logging, and team health monitoring — in one platform.
        </p>

        {/* CTAs */}
        <div className={cn(
          'flex flex-col sm:flex-row items-center justify-center gap-3 mb-16 transition-all duration-700 delay-200',
          mounted ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-4'
        )}>
          <Link href="/login">
            <button className="flex items-center gap-2 text-base font-semibold text-white px-7 py-3.5 rounded-xl shadow-2xl hover:opacity-90 active:scale-95 transition-all"
              style={{ background: 'linear-gradient(135deg,#6366f1,#7c3aed)', boxShadow: '0 0 40px rgba(99,102,241,0.3)' }}>
              Launch Dashboard
              <ChevronRight className="w-5 h-5" />
            </button>
          </Link>
          <Link href="/register">
            <button className="flex items-center gap-2 text-base font-medium text-white/70 px-7 py-3.5 rounded-xl border border-white/12 hover:border-white/25 hover:text-white hover:bg-white/5 transition-all">
              Create account
              <ArrowRight className="w-4 h-4" />
            </button>
          </Link>
        </div>

        {/* Stats strip */}
        <div className={cn(
          'inline-flex items-center gap-0 rounded-2xl border border-white/8 overflow-hidden mb-16 transition-all duration-700 delay-300',
          mounted ? 'opacity-100' : 'opacity-0'
        )} style={{ background: 'rgba(255,255,255,0.025)' }}>
          {stats.map((s, i) => (
            <div key={i} className={cn('px-7 py-4 text-center', i > 0 && 'border-l border-white/8')}>
              <div className="text-2xl font-bold text-white tabular-nums">{s.value}<span className="text-white/30">{s.suffix}</span></div>
              <div className="text-xs text-white/35 mt-0.5">{s.label}</div>
            </div>
          ))}
        </div>

        {/* Dashboard preview */}
        <div className={cn(
          'max-w-4xl mx-auto transition-all duration-1000 delay-500',
          mounted ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-8'
        )}>
          <DashboardPreview />
        </div>
      </section>

      {/* ── Features ───────────────────────────────────────────────────────── */}
      <section id="features" className="relative py-28 px-6" style={{ zIndex: 1 }}>
        <div className="max-w-6xl mx-auto">
          <div className="text-center mb-16">
            <div className="text-xs font-semibold text-indigo-400 uppercase tracking-[0.2em] mb-4">Platform Features</div>
            <h2 className="text-4xl md:text-5xl font-bold text-white mb-5 tracking-tight">
              Everything your team needs
            </h2>
            <p className="text-white/40 text-lg max-w-xl mx-auto">
              Six core modules, all fully wired to a live PostgreSQL database — no mock data.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {features.map((f, i) => (
              <div key={i}
                className="group relative p-6 rounded-2xl border border-white/6 hover:border-white/12 transition-all duration-300 overflow-hidden cursor-default"
                style={{ background: 'rgba(255,255,255,0.02)' }}>
                {/* Hover glow */}
                <div className="absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-300 pointer-events-none rounded-2xl"
                  style={{ background: `radial-gradient(circle at 20% 20%, ${f.accent}10 0%, transparent 60%)` }} />

                <div className="relative">
                  <div className="w-10 h-10 rounded-xl flex items-center justify-center mb-5"
                    style={{ background: f.accent + '18', border: `1px solid ${f.accent}30` }}>
                    <f.icon className="w-5 h-5" style={{ color: f.accent }} />
                  </div>
                  <h3 className="text-white font-semibold text-base mb-2">{f.title}</h3>
                  <p className="text-white/40 text-sm leading-relaxed mb-5">{f.description}</p>
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="w-3.5 h-3.5 flex-shrink-0" style={{ color: f.accent }} />
                    <span className="text-xs font-medium" style={{ color: f.accent + 'cc' }}>{f.metric}</span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── How it works ───────────────────────────────────────────────────── */}
      <section id="how-it-works" className="relative py-28 px-6 border-t border-white/5" style={{ zIndex: 1 }}>
        <div className="max-w-5xl mx-auto">
          <div className="text-center mb-16">
            <div className="text-xs font-semibold text-indigo-400 uppercase tracking-[0.2em] mb-4">The Flow</div>
            <h2 className="text-4xl md:text-5xl font-bold text-white tracking-tight">How it works</h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {steps.map((s, i) => (
              <div key={i} className="relative p-8 rounded-2xl border border-white/6 overflow-hidden"
                style={{ background: 'rgba(255,255,255,0.02)' }}>
                <div className="text-[64px] font-black leading-none mb-6 select-none"
                  style={{
                    background: 'linear-gradient(135deg,rgba(99,102,241,0.15),rgba(99,102,241,0.03))',
                    WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent', backgroundClip: 'text',
                  }}>
                  {s.n}
                </div>
                <h3 className="text-white font-semibold text-lg mb-3">{s.title}</h3>
                <p className="text-white/40 text-sm leading-relaxed">{s.body}</p>

                {/* Connector arrow (not last) */}
                {i < steps.length - 1 && (
                  <div className="hidden md:block absolute -right-3 top-1/2 -translate-y-1/2 z-10">
                    <div className="w-6 h-6 rounded-full border border-indigo-500/30 bg-[#060810] flex items-center justify-center">
                      <ChevronRight className="w-3 h-3 text-indigo-400" />
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── Roles ──────────────────────────────────────────────────────────── */}
      <section id="roles" className="relative py-28 px-6 border-t border-white/5" style={{ zIndex: 1 }}>
        <div className="max-w-5xl mx-auto">
          <div className="text-center mb-16">
            <div className="text-xs font-semibold text-indigo-400 uppercase tracking-[0.2em] mb-4">Access Levels</div>
            <h2 className="text-4xl md:text-5xl font-bold text-white mb-5 tracking-tight">Built for every role</h2>
            <p className="text-white/40 text-lg max-w-lg mx-auto">
              Tailored views and permissions for employees, managers, and admins.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {roles.map((r) => (
              <div key={r.label}
                className={cn('p-7 rounded-2xl border transition-all duration-300 hover:scale-[1.01]', r.color)}>
                <div className="text-3xl mb-4">{r.icon}</div>
                <div className={cn('text-lg font-bold mb-5', r.text)}>{r.label}</div>
                <ul className="space-y-2.5">
                  {r.items.map(item => (
                    <li key={item} className="flex items-center gap-3 text-sm text-white/50">
                      <div className="w-1.5 h-1.5 rounded-full flex-shrink-0" style={{ background: 'currentColor' }} />
                      {item}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── Demo credentials strip ─────────────────────────────────────────── */}
      <section className="relative py-16 px-6 border-t border-white/5" style={{ zIndex: 1 }}>
        <div className="max-w-4xl mx-auto rounded-2xl border border-indigo-500/20 p-8 text-center"
          style={{ background: 'rgba(99,102,241,0.04)' }}>
          <div className="text-sm font-semibold text-indigo-400 mb-2 uppercase tracking-widest">Try it now</div>
          <h3 className="text-2xl font-bold text-white mb-2">Demo credentials ready to go</h3>
          <p className="text-white/40 text-sm mb-6">All accounts use password <code className="px-1.5 py-0.5 rounded bg-white/8 text-white/70 font-mono text-xs">demo1234</code></p>
          <div className="flex flex-wrap items-center justify-center gap-3 mb-7">
            {[
              { email: 'admin@skillforge.io', role: 'Admin', color: 'bg-red-500/15 text-red-300 border-red-500/25' },
              { email: 'varun.sharma@skillforge.io', role: 'Manager', color: 'bg-indigo-500/15 text-indigo-300 border-indigo-500/25' },
              { email: 'aryan.singh@skillforge.io', role: 'Employee', color: 'bg-blue-500/15 text-blue-300 border-blue-500/25' },
            ].map(a => (
              <div key={a.email} className={cn('flex items-center gap-2 px-4 py-2 rounded-xl border text-sm', a.color)}>
                <span className="font-medium">{a.role}</span>
                <span className="opacity-60">·</span>
                <code className="font-mono text-xs opacity-80">{a.email}</code>
              </div>
            ))}
          </div>
          <Link href="/login">
            <button className="text-sm font-semibold text-white px-8 py-3.5 rounded-xl hover:opacity-90 active:scale-95 transition-all"
              style={{ background: 'linear-gradient(135deg,#6366f1,#7c3aed)', boxShadow: '0 0 32px rgba(99,102,241,0.25)' }}>
              Open Dashboard →
            </button>
          </Link>
        </div>
      </section>

      {/* ── Footer ─────────────────────────────────────────────────────────── */}
      <footer className="relative border-t border-white/5 py-8 px-6" style={{ zIndex: 1 }}>
        <div className="max-w-6xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <div className="w-6 h-6 rounded-lg flex items-center justify-center"
              style={{ background: 'linear-gradient(135deg,#6366f1,#8b5cf6)' }}>
              <svg viewBox="0 0 24 24" fill="none" className="w-3.5 h-3.5">
                <path d="M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5" stroke="white" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </div>
            <span className="text-white/40 text-sm font-medium">SkillForge</span>
            <span className="text-white/15 text-sm">© 2026</span>
          </div>
          <div className="text-white/20 text-xs">
            Next.js 16 · TypeScript · PostgreSQL · Prisma 7
          </div>
        </div>
      </footer>
    </div>
  );
}
