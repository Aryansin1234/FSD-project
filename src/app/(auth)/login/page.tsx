'use client';

import Link from 'next/link';
import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import {
  Eye, EyeOff, ArrowRight, Loader2, Sun, Moon,
  CheckCircle2, Clock, Zap, BarChart3,
} from 'lucide-react';
import { cn } from '@/lib/utils';

// ── Demo accounts ─────────────────────────────────────────────────────────────

const DEMO_ACCOUNTS = [
  {
    email:       'admin@skillforge.io',
    name:        'System Admin',
    role:        'Admin',
    initials:    'SA',
    description: 'Full system access',
    avatarColor: '#ef4444',
    text:        'text-red-500',
    bg:          'bg-red-500/10',
    border:      'border-red-500/30',
    ring:        'ring-red-500/40',
  },
  {
    email:       'varun.sharma@skillforge.io',
    name:        'Varun D',
    role:        'Manager',
    initials:    'AR',
    description: 'Team management',
    avatarColor: '#6366f1',
    text:        'text-indigo-500',
    bg:          'bg-indigo-500/10',
    border:      'border-indigo-500/30',
    ring:        'ring-indigo-500/40',
  },
  {
    email:       'aryan.singh@skillforge.io',
    name:        'Aryan Singh',
    role:        'Employee',
    initials:    'SC',
    description: 'Tasks & skills',
    avatarColor: '#3b82f6',
    text:        'text-blue-500',
    bg:          'bg-blue-500/10',
    border:      'border-blue-500/30',
    ring:        'ring-blue-500/40',
  },
] as const;

const FEATURES = [
  { icon: CheckCircle2, label: 'Task management with Kanban board'       },
  { icon: Clock,        label: 'Effort logging & timesheet approvals'    },
  { icon: Zap,          label: 'Skill profiling & career path planning'  },
  { icon: BarChart3,    label: 'Burnout monitoring & team analytics'     },
];

// ── Page ──────────────────────────────────────────────────────────────────────

export default function LoginPage() {
  const router = useRouter();

  const [email,    setEmail]    = useState('aryan.singh@skillforge.io');
  const [password, setPassword] = useState('demo1234');
  const [showPass, setShowPass] = useState(false);
  const [loading,  setLoading]  = useState(false);
  const [error,    setError]    = useState('');
  const [dark,     setDark]     = useState(true);

  // Sync icon state with real DOM class after hydration
  useEffect(() => {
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

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      const res  = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json();
      if (!res.ok) { setError(data.error || 'Login failed'); return; }
      router.push('/overview');
    } catch {
      setError('Network error. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex bg-background">

      {/* ── Theme toggle ──────────────────────────────────────────────────── */}
      <button
        onClick={toggleTheme}
        className="fixed top-4 right-4 z-50 w-9 h-9 rounded-xl flex items-center justify-center border border-border bg-card text-muted-foreground hover:text-foreground hover:bg-muted shadow-sm transition-all"
        title={dark ? 'Switch to light mode' : 'Switch to dark mode'}
      >
        {dark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
      </button>

      {/* ── Left branding panel — always dark ─────────────────────────────── */}
      <div
        className="hidden lg:flex flex-col w-[54%] relative overflow-hidden"
        style={{ background: 'linear-gradient(150deg, #07060f 0%, #130f28 55%, #0b0917 100%)' }}
      >
        {/* Orbs */}
        <div className="absolute inset-0 pointer-events-none">
          <div className="absolute -top-16 -left-16 w-[480px] h-[480px] rounded-full opacity-25 blur-[120px]"
            style={{ background: 'radial-gradient(circle, #6366f1, transparent 65%)' }} />
          <div className="absolute bottom-0 right-0 w-[380px] h-[380px] rounded-full opacity-18 blur-[100px]"
            style={{ background: 'radial-gradient(circle, #8b5cf6, transparent 65%)' }} />
        </div>

        {/* Grid overlay */}
        <div className="absolute inset-0 opacity-[0.03]"
          style={{
            backgroundImage:
              'linear-gradient(rgba(255,255,255,1) 1px,transparent 1px),' +
              'linear-gradient(90deg,rgba(255,255,255,1) 1px,transparent 1px)',
            backgroundSize: '60px 60px',
          }} />

        {/* Inner content */}
        <div className="relative flex flex-col h-full px-12 py-10">
          {/* Logo */}
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0"
              style={{ background: 'linear-gradient(135deg, #6366f1, #8b5cf6)' }}>
              <svg viewBox="0 0 24 24" fill="none" className="w-4 h-4">
                <path d="M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5"
                  stroke="white" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </div>
            <span className="text-base font-bold text-white tracking-tight">SkillForge</span>
          </div>

          {/* Hero text */}
          <div className="my-auto space-y-8 max-w-md">
            <div>
              <h2 className="text-[40px] font-extrabold text-white leading-[1.1] tracking-tight mb-5">
                Your workforce,
                <br />
                <span style={{
                  background: 'linear-gradient(135deg, #818cf8 0%, #a78bfa 55%, #c084fc 100%)',
                  WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent', backgroundClip: 'text',
                }}>
                  fully visible.
                </span>
              </h2>
              <p className="text-white/40 text-[15px] leading-relaxed">
                One platform to manage tasks, track skills, monitor
                team health, and grow your people.
              </p>
            </div>

            {/* Features */}
            <ul className="space-y-3.5">
              {FEATURES.map((f, i) => (
                <li key={i} className="flex items-center gap-3.5">
                  <div className="w-7 h-7 rounded-lg flex items-center justify-center flex-shrink-0"
                    style={{ background: 'rgba(99,102,241,0.14)', border: '1px solid rgba(99,102,241,0.28)' }}>
                    <f.icon className="w-3.5 h-3.5 text-indigo-400" />
                  </div>
                  <span className="text-sm text-white/50">{f.label}</span>
                </li>
              ))}
            </ul>

            {/* Avatar stack + hint */}
            <div className="flex items-center gap-3 pt-1">
              <div className="flex -space-x-2">
                {[
                  { c: '#6366f1', i: 'AR' }, { c: '#3b82f6', i: 'SC' },
                  { c: '#10b981', i: 'MJ' }, { c: '#f59e0b', i: 'PP' },
                ].map((a, i) => (
                  <div key={i}
                    className="w-7 h-7 rounded-full border-2 flex items-center justify-center text-[9px] font-bold text-white"
                    style={{ background: a.c, borderColor: '#130f28' }}>
                    {a.i}
                  </div>
                ))}
              </div>
              <span className="text-xs text-white/30">3 roles · 6 demo accounts ready</span>
            </div>
          </div>

          <div className="mt-auto text-white/20 text-xs">© 2026 SkillForge</div>
        </div>
      </div>

      {/* ── Right form panel ──────────────────────────────────────────────── */}
      <div className="flex-1 flex flex-col items-center justify-center px-6 py-10 lg:px-12">
        <div className="w-full max-w-[360px]">

          {/* Mobile logo */}
          <div className="flex lg:hidden items-center gap-2.5 mb-8">
            <div className="w-8 h-8 rounded-xl flex items-center justify-center"
              style={{ background: 'linear-gradient(135deg, #6366f1, #8b5cf6)' }}>
              <svg viewBox="0 0 24 24" fill="none" className="w-4 h-4">
                <path d="M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5"
                  stroke="white" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </div>
            <span className="text-base font-bold text-foreground">SkillForge</span>
          </div>

          {/* Heading */}
          <div className="mb-7">
            <h1 className="text-[22px] font-bold text-foreground mb-1">Welcome back</h1>
            <p className="text-sm text-muted-foreground">Sign in to your workforce dashboard</p>
          </div>

          {/* Demo selector */}
          <div className="mb-6">
            <p className="text-[11px] font-semibold text-muted-foreground uppercase tracking-widest mb-3">
              Quick demo access
            </p>
            <div className="grid grid-cols-3 gap-2">
              {DEMO_ACCOUNTS.map(acc => {
                const sel = email === acc.email;
                return (
                  <button
                    key={acc.email}
                    type="button"
                    onClick={() => { setEmail(acc.email); setPassword('demo1234'); setError(''); }}
                    className={cn(
                      'flex flex-col items-center gap-2 py-3 px-2 rounded-xl border text-center transition-all duration-150 hover:shadow-sm',
                      sel
                        ? cn(acc.bg, acc.border, 'ring-2', acc.ring, 'shadow-sm')
                        : 'border-border bg-card hover:bg-muted/50',
                    )}
                  >
                    <div className="w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold text-white flex-shrink-0"
                      style={{ background: acc.avatarColor }}>
                      {acc.initials}
                    </div>
                    <div>
                      <div className={cn('text-xs font-semibold', sel ? acc.text : 'text-foreground')}>
                        {acc.role}
                      </div>
                      <div className="text-[10px] text-muted-foreground leading-snug">{acc.description}</div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Divider */}
          <div className="flex items-center gap-3 mb-6">
            <div className="flex-1 h-px bg-border" />
            <span className="text-[11px] text-muted-foreground">or enter credentials</span>
            <div className="flex-1 h-px bg-border" />
          </div>

          {/* Form */}
          <form onSubmit={handleLogin} className="space-y-4">
            {/* Email */}
            <div className="space-y-1.5">
              <label className="text-sm font-medium text-foreground">Email</label>
              <input
                type="email"
                value={email}
                onChange={e => setEmail(e.target.value)}
                placeholder="you@company.com"
                required
                className="w-full h-10 px-3.5 rounded-xl border border-border bg-background text-foreground placeholder:text-muted-foreground/60 text-sm focus:outline-none focus:ring-2 focus:ring-primary/25 focus:border-primary/50 transition-all"
              />
            </div>

            {/* Password */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label className="text-sm font-medium text-foreground">Password</label>
                <span className="text-[11px] text-muted-foreground">
                  All demos: <code className="font-mono">demo1234</code>
                </span>
              </div>
              <div className="relative">
                <input
                  type={showPass ? 'text' : 'password'}
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                  placeholder="••••••••"
                  required
                  className="w-full h-10 px-3.5 pr-11 rounded-xl border border-border bg-background text-foreground placeholder:text-muted-foreground/60 text-sm focus:outline-none focus:ring-2 focus:ring-primary/25 focus:border-primary/50 transition-all"
                />
                <button
                  type="button"
                  onClick={() => setShowPass(!showPass)}
                  className="absolute right-3.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
                >
                  {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {/* Error */}
            {error && (
              <div className="flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl bg-destructive/8 border border-destructive/20 text-destructive text-sm">
                <span className="text-base leading-none flex-shrink-0">⚠</span>
                <span>{error}</span>
              </div>
            )}

            {/* Submit */}
            <button
              type="submit"
              disabled={loading}
              className="w-full h-11 rounded-xl text-sm font-semibold text-white flex items-center justify-center gap-2 transition-all hover:opacity-90 active:scale-[0.98] disabled:opacity-55 disabled:cursor-not-allowed"
              style={{
                background: 'linear-gradient(135deg, #6366f1, #7c3aed)',
                boxShadow: '0 4px 20px rgba(99,102,241,0.3)',
              }}
            >
              {loading
                ? <><Loader2 className="w-4 h-4 animate-spin" /> Signing in…</>
                : <>Sign in <ArrowRight className="w-4 h-4" /></>}
            </button>
          </form>

          {/* Register link */}
          <p className="mt-5 text-center text-sm text-muted-foreground">
            No account?{' '}
            <Link href="/register" className="font-semibold text-primary hover:underline underline-offset-4 transition-colors">
              Create one free
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
