'use client';

import Link from 'next/link';
import { useState, useEffect } from 'react';
import {
  BarChart3, Users, Shield, Clock,
  ChevronRight, ArrowRight, CheckCircle2, Zap,
  Target, Activity, Award, FolderKanban, Sun, Moon,
} from 'lucide-react';
import { cn } from '@/lib/utils';

// ── Static data ───────────────────────────────────────────────────────────────

const features = [
  { icon: Target,    title: 'Task Lifecycle Management',   description: 'Create tasks, assign to the right person, track through open → in progress → review → done with a live Kanban board.',              metric: 'Full drag-and-drop Kanban',  accent: '#6366f1' },
  { icon: Clock,     title: 'Effort Logging & Timesheets', description: 'Employees log daily hours per task. Weekly submit + manager approval flow with email notifications at every step.',               metric: 'Date-restricted logging',    accent: '#10b981' },
  { icon: Zap,       title: 'Live Skill Profiles',         description: 'Every employee maintains a verified skill profile with proficiency levels. Peer endorsements and skill gap heatmaps for the team.', metric: '5-level proficiency scale',  accent: '#f59e0b' },
  { icon: Activity,  title: 'Burnout Risk Monitoring',     description: 'Weekly burnout snapshots per employee — Low / Medium / High / Critical bands. Trend charts surface risk early.',                   metric: '4-band risk model',          accent: '#ef4444' },
  { icon: BarChart3, title: 'Analytics & Reports',         description: 'Real workload distribution, task velocity charts, skill heatmaps. 4-tab reports with one-click CSV export.',                       metric: 'Live DB-backed analytics',   accent: '#8b5cf6' },
  { icon: Award,     title: 'Career Path Planning',        description: 'Employees see personalised career paths based on real skill levels. Gap visualisation and suggested learning milestones.',          metric: 'Radar + gap analysis',       accent: '#06b6d4' },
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
  { label: 'Employee', icon: '👤', items: ['Log effort daily', 'Manage your skills', 'Track career path', 'View your tasks'],           darkStyle: 'dark:border-blue-500/30 dark:bg-blue-500/5',    lightStyle: 'border-blue-500/20 bg-blue-50',    text: 'text-blue-600 dark:text-blue-400' },
  { label: 'Manager',  icon: '👔', items: ['Approve registrations', 'Create & assign tasks', 'Approve timesheets', 'Monitor team health'], darkStyle: 'dark:border-indigo-500/30 dark:bg-indigo-500/5', lightStyle: 'border-indigo-500/20 bg-indigo-50', text: 'text-indigo-600 dark:text-indigo-400' },
  { label: 'Admin',    icon: '🛡️', items: ['Full system access', 'Audit log viewer', 'User management', 'All manager features'],          darkStyle: 'dark:border-emerald-500/30 dark:bg-emerald-500/5',lightStyle: 'border-emerald-500/20 bg-emerald-50',text: 'text-emerald-600 dark:text-emerald-400' },
];

// ── Dashboard preview (intentionally always-dark — shows the app UI) ──────────

function DashboardPreview() {
  return (
    <div className="rounded-2xl overflow-hidden border border-white/10 shadow-[0_32px_80px_rgba(0,0,0,0.5)]"
      style={{ background: 'rgba(10,10,18,0.95)' }}>
      {/* Browser chrome */}
      <div className="flex items-center gap-2 px-4 py-3 border-b border-white/8"
        style={{ background: 'rgba(255,255,255,0.03)' }}>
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
      {/* Shell */}
      <div className="flex h-[300px] sm:h-[340px] overflow-hidden">
        {/* Sidebar */}
        <div className="w-14 flex-shrink-0 border-r border-white/6 py-4 flex flex-col items-center gap-3"
          style={{ background: 'rgba(5,5,12,0.9)' }}>
          <div className="w-7 h-7 rounded-lg flex items-center justify-center mb-2"
            style={{ background: 'linear-gradient(135deg,#6366f1,#8b5cf6)' }}>
            <div className="w-3 h-3 rounded-sm bg-white/80" />
          </div>
          {[BarChart3, FolderKanban, Clock, Users, Shield].map((Icon, i) => (
            <div key={i} className={cn('w-8 h-8 rounded-lg flex items-center justify-center', i === 0 ? 'bg-indigo-500/20' : '')}>
              <Icon className={cn('w-3.5 h-3.5', i === 0 ? 'text-indigo-400' : 'text-white/25')} />
            </div>
          ))}
        </div>
        {/* Main */}
        <div className="flex-1 p-5 overflow-hidden" style={{ background: 'rgba(8,8,16,0.95)' }}>
          <div className="flex items-center justify-between mb-5">
            <div>
              <div className="text-white/80 text-sm font-semibold">Overview</div>
              <div className="text-white/30 text-[11px]">Monday, 23 Nov 2026</div>
            </div>
            <div className="flex items-center gap-1.5">
              <div className="w-5 h-5 rounded-full bg-indigo-500/30 flex items-center justify-center text-[8px] font-bold text-indigo-300">AS</div>
              <div className="text-[11px] text-white/40">Aryan Singh</div>
            </div>
          </div>
          <div className="grid grid-cols-3 gap-3 mb-4">
            {[{ l: 'Active Tasks', v: '5', c: '#6366f1' }, { l: 'Hours This Week', v: '38h', c: '#10b981' }, { l: 'Skill Score', v: '78', c: '#f59e0b' }].map(s => (
              <div key={s.l} className="rounded-xl p-3 border border-white/5" style={{ background: 'rgba(255,255,255,0.025)' }}>
                <div className="text-white/35 text-[10px] mb-1.5">{s.l}</div>
                <div className="text-lg font-bold" style={{ color: s.c }}>{s.v}</div>
              </div>
            ))}
          </div>
          <div className="grid grid-cols-5 gap-3">
            <div className="col-span-2 rounded-xl p-3 border border-white/5" style={{ background: 'rgba(255,255,255,0.02)' }}>
              <div className="text-white/35 text-[10px] mb-2">Team Health</div>
              <div className="space-y-2">
                {[{ n: 'Aryan S.', v: 28, c: '#10b981' }, { n: 'Marcus J.', v: 82, c: '#ef4444' }, { n: 'Priya P.', v: 15, c: '#10b981' }].map(m => (
                  <div key={m.n} className="flex items-center gap-2">
                    <div className="w-4 h-4 rounded-full flex-shrink-0" style={{ background: m.c + '30' }} />
                    <div className="flex-1"><div className="h-1 rounded-full" style={{ background: 'rgba(255,255,255,0.08)' }}><div className="h-full rounded-full" style={{ width: `${m.v}%`, background: m.c }} /></div></div>
                    <div className="text-[9px]" style={{ color: m.c }}>{m.v}</div>
                  </div>
                ))}
              </div>
            </div>
            <div className="col-span-3 rounded-xl p-3 border border-white/5" style={{ background: 'rgba(255,255,255,0.02)' }}>
              <div className="text-white/35 text-[10px] mb-2">Task Board</div>
              <div className="grid grid-cols-3 gap-1.5">
                {[
                  { col: 'Open', color: '#6b7280', tasks: ['Deploy env', 'Code review'] },
                  { col: 'In Progress', color: '#6366f1', tasks: ['Payment API', 'DB opt.'] },
                  { col: 'Review', color: '#f59e0b', tasks: ['Skill radar'] },
                ].map(col => (
                  <div key={col.col}>
                    <div className="text-[9px] font-semibold mb-1 flex items-center gap-1" style={{ color: col.color }}>
                      <div className="w-1 h-1 rounded-full" style={{ background: col.color }} />{col.col}
                    </div>
                    {col.tasks.map(t => (
                      <div key={t} className="p-1.5 rounded-lg mb-1 border border-white/5 text-[9px] text-white/45 leading-tight" style={{ background: 'rgba(255,255,255,0.03)' }}>{t}</div>
                    ))}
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
  const [dark,    setDark]    = useState(true);

  useEffect(() => {
    setMounted(true);
    setDark(document.documentElement.classList.contains('dark'));
  }, []);

  const toggleTheme = () => {
    const isDark = document.documentElement.classList.contains('dark');
    if (isDark) {
      document.documentElement.classList.remove('dark');
      try { localStorage.setItem('sf-theme', 'light'); } catch {}
      setDark(false);
    } else {
      document.documentElement.classList.add('dark');
      try { localStorage.setItem('sf-theme', 'dark'); } catch {}
      setDark(true);
    }
  };

  return (
    <div className="min-h-screen bg-background text-foreground overflow-x-hidden">

      {/* ── Background decoration ─────────────────────────────────────────── */}
      <div className="fixed inset-0 pointer-events-none select-none" style={{ zIndex: 0 }}>
        {/* Grid — subtle in light, visible in dark */}
        <div className="absolute inset-0 dark:opacity-100 opacity-30" style={{
          backgroundImage: 'linear-gradient(rgba(99,102,241,0.06) 1px,transparent 1px),linear-gradient(90deg,rgba(99,102,241,0.06) 1px,transparent 1px)',
          backgroundSize: '72px 72px',
        }} />
        {/* Orbs — softer in light mode */}
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[900px] h-[500px] rounded-full blur-[120px] dark:opacity-30 opacity-10"
          style={{ background: 'radial-gradient(ellipse,#4f46e5 0%,#7c3aed 40%,transparent 70%)' }} />
        <div className="absolute top-[60vh] right-0 w-[500px] h-[500px] rounded-full blur-[100px] dark:opacity-15 opacity-5"
          style={{ background: 'radial-gradient(circle,#0ea5e9,transparent)' }} />
        <div className="absolute top-[120vh] left-0 w-[400px] h-[400px] rounded-full blur-[100px] dark:opacity-10 opacity-5"
          style={{ background: 'radial-gradient(circle,#8b5cf6,transparent)' }} />
      </div>

      {/* ── Navbar ─────────────────────────────────────────────────────────── */}
      <nav className="fixed top-0 left-0 right-0 z-50 h-16 flex items-center justify-between px-6 md:px-10 border-b border-border backdrop-blur-xl"
        style={{ background: dark ? 'rgba(6,8,16,0.80)' : 'rgba(255,255,255,0.85)' }}>

        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-xl flex items-center justify-center flex-shrink-0"
            style={{ background: 'linear-gradient(135deg,#6366f1,#8b5cf6)' }}>
            <svg viewBox="0 0 24 24" fill="none" className="w-4 h-4">
              <path d="M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </div>
          <span className="text-base font-bold tracking-tight text-foreground">SkillForge</span>
        </div>

        <div className="hidden md:flex items-center gap-8">
          {['#features', '#how-it-works', '#roles'].map((href, i) => (
            <a key={href} href={href} className="text-sm text-muted-foreground hover:text-foreground transition-colors">
              {['Features', 'How it works', 'Roles'][i]}
            </a>
          ))}
        </div>

        <div className="flex items-center gap-2">
          {/* Theme toggle */}
          <button onClick={toggleTheme}
            className="w-9 h-9 rounded-xl flex items-center justify-center border border-border text-muted-foreground hover:text-foreground hover:bg-muted transition-all"
            title={dark ? 'Switch to light mode' : 'Switch to dark mode'}>
            {dark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>

          <Link href="/login">
            <button className="hidden sm:block text-sm text-muted-foreground hover:text-foreground px-4 py-2 rounded-lg hover:bg-muted transition-all">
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
          'inline-flex items-center gap-2.5 px-4 py-2 rounded-full border border-border mb-8 bg-muted/40 transition-all duration-700',
          mounted ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-2',
        )}>
          <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse flex-shrink-0" />
          <span className="text-sm text-muted-foreground font-medium">Workforce Skills Management Platform</span>
        </div>

        {/* Headline */}
        <h1 className={cn(
          'text-5xl sm:text-6xl md:text-[80px] font-extrabold leading-[1.05] tracking-tight mb-6 transition-all duration-700 delay-75',
          mounted ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-4',
        )}>
          <span className="text-foreground">Every person.</span>
          <br />
          <span style={{
            background: 'linear-gradient(135deg,#818cf8 0%,#a78bfa 50%,#c084fc 100%)',
            WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent', backgroundClip: 'text',
          }}>
            Right task.
          </span>
          <br />
          <span className="text-foreground">Every time.</span>
        </h1>

        {/* Subtext */}
        <p className={cn(
          'text-lg md:text-xl text-muted-foreground max-w-xl mx-auto mb-10 leading-relaxed transition-all duration-700 delay-150',
          mounted ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-4',
        )}>
          Manage your workforce with real-time skills tracking, task assignment,
          effort logging, and team health monitoring — in one platform.
        </p>

        {/* CTAs */}
        <div className={cn(
          'flex flex-col sm:flex-row items-center justify-center gap-3 mb-16 transition-all duration-700 delay-200',
          mounted ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-4',
        )}>
          <Link href="/login">
            <button className="flex items-center gap-2 text-base font-semibold text-white px-7 py-3.5 rounded-xl hover:opacity-90 active:scale-95 transition-all"
              style={{ background: 'linear-gradient(135deg,#6366f1,#7c3aed)', boxShadow: '0 0 40px rgba(99,102,241,0.25)' }}>
              Launch Dashboard <ChevronRight className="w-5 h-5" />
            </button>
          </Link>
          <Link href="/register">
            <button className="flex items-center gap-2 text-base font-medium text-muted-foreground px-7 py-3.5 rounded-xl border border-border hover:border-primary/40 hover:text-foreground hover:bg-muted/50 transition-all">
              Create account <ArrowRight className="w-4 h-4" />
            </button>
          </Link>
        </div>

        {/* Stats strip */}
        <div className={cn(
          'inline-flex items-center gap-0 rounded-2xl border border-border overflow-hidden mb-16 bg-card transition-all duration-700 delay-300',
          mounted ? 'opacity-100' : 'opacity-0',
        )}>
          {stats.map((s, i) => (
            <div key={i} className={cn('px-7 py-4 text-center', i > 0 && 'border-l border-border')}>
              <div className="text-2xl font-bold text-foreground tabular-nums">
                {s.value}<span className="text-muted-foreground/50">{s.suffix}</span>
              </div>
              <div className="text-xs text-muted-foreground mt-0.5">{s.label}</div>
            </div>
          ))}
        </div>

        {/* Dashboard preview */}
        <div className={cn(
          'max-w-4xl mx-auto transition-all duration-1000 delay-500',
          mounted ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-8',
        )}>
          <DashboardPreview />
        </div>
      </section>

      {/* ── Features ───────────────────────────────────────────────────────── */}
      <section id="features" className="relative py-28 px-6" style={{ zIndex: 1 }}>
        <div className="max-w-6xl mx-auto">
          <div className="text-center mb-16">
            <div className="text-xs font-semibold text-indigo-500 uppercase tracking-[0.2em] mb-4">Platform Features</div>
            <h2 className="text-4xl md:text-5xl font-bold text-foreground mb-5 tracking-tight">
              Everything your team needs
            </h2>
            <p className="text-muted-foreground text-lg max-w-xl mx-auto">
              Six core modules, all fully wired to a live PostgreSQL database — no mock data.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {features.map((f, i) => (
              <div key={i}
                className="group relative p-6 rounded-2xl border border-border hover:border-primary/20 bg-card transition-all duration-300 overflow-hidden cursor-default hover:shadow-md">
                {/* Hover glow */}
                <div className="absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-300 pointer-events-none rounded-2xl"
                  style={{ background: `radial-gradient(circle at 20% 20%, ${f.accent}10 0%, transparent 60%)` }} />
                <div className="relative">
                  <div className="w-10 h-10 rounded-xl flex items-center justify-center mb-5"
                    style={{ background: f.accent + '15', border: `1px solid ${f.accent}25` }}>
                    <f.icon className="w-5 h-5" style={{ color: f.accent }} />
                  </div>
                  <h3 className="text-foreground font-semibold text-base mb-2">{f.title}</h3>
                  <p className="text-muted-foreground text-sm leading-relaxed mb-5">{f.description}</p>
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="w-3.5 h-3.5 flex-shrink-0" style={{ color: f.accent }} />
                    <span className="text-xs font-medium" style={{ color: f.accent }}>{f.metric}</span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── How it works ───────────────────────────────────────────────────── */}
      <section id="how-it-works" className="relative py-28 px-6 border-t border-border" style={{ zIndex: 1 }}>
        <div className="max-w-5xl mx-auto">
          <div className="text-center mb-16">
            <div className="text-xs font-semibold text-indigo-500 uppercase tracking-[0.2em] mb-4">The Flow</div>
            <h2 className="text-4xl md:text-5xl font-bold text-foreground tracking-tight">How it works</h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {steps.map((s, i) => (
              <div key={i} className="relative p-8 rounded-2xl border border-border bg-card overflow-hidden hover:shadow-md transition-all">
                <div className="text-[64px] font-black leading-none mb-6 select-none"
                  style={{
                    background: 'linear-gradient(135deg,rgba(99,102,241,0.25),rgba(99,102,241,0.05))',
                    WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent', backgroundClip: 'text',
                  }}>
                  {s.n}
                </div>
                <h3 className="text-foreground font-semibold text-lg mb-3">{s.title}</h3>
                <p className="text-muted-foreground text-sm leading-relaxed">{s.body}</p>
                {i < steps.length - 1 && (
                  <div className="hidden md:block absolute -right-3 top-1/2 -translate-y-1/2 z-10">
                    <div className="w-6 h-6 rounded-full border border-border bg-background flex items-center justify-center">
                      <ChevronRight className="w-3 h-3 text-indigo-500" />
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── Roles ──────────────────────────────────────────────────────────── */}
      <section id="roles" className="relative py-28 px-6 border-t border-border" style={{ zIndex: 1 }}>
        <div className="max-w-5xl mx-auto">
          <div className="text-center mb-16">
            <div className="text-xs font-semibold text-indigo-500 uppercase tracking-[0.2em] mb-4">Access Levels</div>
            <h2 className="text-4xl md:text-5xl font-bold text-foreground mb-5 tracking-tight">Built for every role</h2>
            <p className="text-muted-foreground text-lg max-w-lg mx-auto">
              Tailored views and permissions for employees, managers, and admins.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {roles.map((r) => (
              <div key={r.label}
                className={cn('p-7 rounded-2xl border transition-all duration-300 hover:scale-[1.01] hover:shadow-md', r.lightStyle, r.darkStyle)}>
                <div className="text-3xl mb-4">{r.icon}</div>
                <div className={cn('text-lg font-bold mb-5', r.text)}>{r.label}</div>
                <ul className="space-y-2.5">
                  {r.items.map(item => (
                    <li key={item} className="flex items-center gap-3 text-sm text-muted-foreground">
                      <div className="w-1.5 h-1.5 rounded-full bg-current flex-shrink-0" />
                      {item}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── Demo credentials ───────────────────────────────────────────────── */}
      <section className="relative py-16 px-6 border-t border-border" style={{ zIndex: 1 }}>
        <div className="max-w-4xl mx-auto rounded-2xl border border-indigo-500/20 bg-indigo-500/5 p-8 text-center">
          <div className="text-sm font-semibold text-indigo-500 mb-2 uppercase tracking-widest">Try it now</div>
          <h3 className="text-2xl font-bold text-foreground mb-2">Demo credentials ready to go</h3>
          <p className="text-muted-foreground text-sm mb-6">
            All accounts use password{' '}
            <code className="px-1.5 py-0.5 rounded bg-muted text-foreground font-mono text-xs">demo1234</code>
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3 mb-7">
            {[
              { email: 'admin@skillforge.io',        role: 'Admin',    cls: 'border-red-500/25 bg-red-500/8 text-red-600 dark:text-red-300'       },
              { email: 'varun.sharma@skillforge.io',  role: 'Manager',  cls: 'border-indigo-500/25 bg-indigo-500/8 text-indigo-600 dark:text-indigo-300' },
              { email: 'aryan.singh@skillforge.io',   role: 'Employee', cls: 'border-blue-500/25 bg-blue-500/8 text-blue-600 dark:text-blue-300'   },
            ].map(a => (
              <div key={a.email} className={cn('flex items-center gap-2 px-4 py-2 rounded-xl border text-sm', a.cls)}>
                <span className="font-semibold">{a.role}</span>
                <span className="opacity-50">·</span>
                <code className="font-mono text-xs opacity-80">{a.email}</code>
              </div>
            ))}
          </div>
          <Link href="/login">
            <button className="text-sm font-semibold text-white px-8 py-3.5 rounded-xl hover:opacity-90 active:scale-95 transition-all"
              style={{ background: 'linear-gradient(135deg,#6366f1,#7c3aed)', boxShadow: '0 0 32px rgba(99,102,241,0.2)' }}>
              Open Dashboard →
            </button>
          </Link>
        </div>
      </section>

      {/* ── Footer ─────────────────────────────────────────────────────────── */}
      <footer className="relative border-t border-border py-8 px-6" style={{ zIndex: 1 }}>
        <div className="max-w-6xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <div className="w-6 h-6 rounded-lg flex items-center justify-center"
              style={{ background: 'linear-gradient(135deg,#6366f1,#8b5cf6)' }}>
              <svg viewBox="0 0 24 24" fill="none" className="w-3.5 h-3.5">
                <path d="M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5" stroke="white" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </div>
            <span className="text-muted-foreground text-sm font-medium">SkillForge</span>
            <span className="text-muted-foreground/40 text-sm">© 2026</span>
          </div>
          <div className="text-muted-foreground/50 text-xs">
            Next.js 16 · TypeScript · PostgreSQL · Prisma 7
          </div>
        </div>
      </footer>
    </div>
  );
}
