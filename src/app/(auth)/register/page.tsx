'use client';

import Link from 'next/link';
import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { Eye, EyeOff, ArrowRight, Loader2, Check, CheckCircle2, Sun, Moon, ChevronLeft } from 'lucide-react';
import { cn } from '@/lib/utils';

const ROLES       = ['Employee', 'Manager'];
const DEPARTMENTS = ['Engineering', 'Product', 'Design', 'Marketing', 'Sales', 'HR', 'Finance', 'Operations'];

interface Manager {
  id: string;
  firstName: string;
  lastName: string;
  role: string;
  department?: { name: string } | null;
}

export default function RegisterPage() {
  const router = useRouter();
  const [step,      setStep]      = useState(1);
  const [loading,   setLoading]   = useState(false);
  const [showPass,  setShowPass]  = useState(false);
  const [error,     setError]     = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [managers,  setManagers]  = useState<Manager[]>([]);
  const [dark,      setDark]      = useState(true);
  const [form,      setForm]      = useState({
    firstName: '', lastName: '', email: '', password: '',
    role: 'Employee', department: 'Engineering', managerId: '',
  });

  useEffect(() => { setDark(document.documentElement.classList.contains('dark')); }, []);

  useEffect(() => {
    fetch('/api/users/managers')
      .then(r => r.json())
      .then(d => setManagers(Array.isArray(d) ? d : []))
      .catch(() => {});
  }, []);

  const toggleTheme = () => {
    const isDark = document.documentElement.classList.contains('dark');
    if (isDark) { document.documentElement.classList.remove('dark'); try { localStorage.setItem('sf-theme', 'light'); } catch {} setDark(false); }
    else        { document.documentElement.classList.add('dark');    try { localStorage.setItem('sf-theme', 'dark');  } catch {} setDark(true);  }
  };

  const f = (k: string, v: string) => setForm(p => ({ ...p, [k]: v }));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (step < 3) { setStep(step + 1); return; }
    setLoading(true); setError('');
    try {
      const res  = await fetch('/api/auth/register', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (!res.ok) { setError(data.error || 'Registration failed'); return; }
      setSubmitted(true);
    } catch { setError('Network error. Please try again.'); }
    finally   { setLoading(false); }
  };

  // ── Submitted success screen ────────────────────────────────────────────────
  if (submitted) {
    return (
      <div className="min-h-screen flex items-center justify-center p-6 bg-background">
        <div className="w-full max-w-sm text-center">
          <div className="w-16 h-16 rounded-full bg-emerald-500/15 flex items-center justify-center mx-auto mb-6">
            <CheckCircle2 className="w-8 h-8 text-emerald-500" />
          </div>
          <h2 className="text-2xl font-bold text-foreground mb-3">Account pending approval</h2>
          <p className="text-muted-foreground mb-6 leading-relaxed">
            Your registration has been submitted. Your manager will review and approve your account.
            You will be notified by email once approved.
          </p>
          <button
            onClick={() => router.push('/login')}
            className="inline-flex items-center gap-2 px-6 py-3 rounded-xl text-sm font-semibold text-white transition-all hover:opacity-90 active:scale-95"
            style={{ background: 'linear-gradient(135deg,#6366f1,#7c3aed)' }}
          >
            Go to Login <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    );
  }

  // ── Input style helper (theme-aware) ────────────────────────────────────────
  const inputClass = "w-full h-10 px-3.5 rounded-xl border border-border bg-background text-foreground placeholder:text-muted-foreground/60 text-sm focus:outline-none focus:ring-2 focus:ring-primary/25 focus:border-primary/50 transition-all";

  // ── Main form ────────────────────────────────────────────────────────────────
  return (
    <div className="min-h-screen bg-background">

      {/* Theme toggle */}
      <button onClick={toggleTheme}
        className="fixed top-4 right-4 z-50 w-9 h-9 rounded-xl flex items-center justify-center border border-border bg-card text-muted-foreground hover:text-foreground hover:bg-muted shadow-sm transition-all"
        title={dark ? 'Switch to light mode' : 'Switch to dark mode'}>
        {dark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
      </button>

      <div className="flex items-center justify-center min-h-screen p-6">
        <div className="w-full max-w-md">

          {/* Logo */}
          <div className="flex items-center gap-3 justify-center mb-8">
            <div className="w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0"
              style={{ background: 'linear-gradient(135deg,#6366f1,#8b5cf6)' }}>
              <svg viewBox="0 0 24 24" fill="none" className="w-4.5 h-4.5 w-5 h-5">
                <path d="M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5"
                  stroke="white" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"/>
              </svg>
            </div>
            <span className="text-xl font-bold text-foreground tracking-tight">SkillForge</span>
          </div>

          {/* Card */}
          <div className="bg-card border border-border rounded-2xl shadow-sm p-7">

            {/* Step indicator */}
            <div className="flex items-center gap-2 mb-6">
              {[1, 2, 3].map(s => (
                <div key={s} className="flex items-center gap-2 flex-1">
                  <div className={cn(
                    'w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold transition-all flex-shrink-0',
                    s < step  ? 'bg-indigo-500 text-white' :
                    s === step ? 'bg-indigo-500 text-white' :
                                 'bg-muted text-muted-foreground',
                  )}>
                    {s < step ? <Check className="w-3.5 h-3.5" /> : s}
                  </div>
                  <span className={cn('text-xs font-medium',
                    s <= step ? 'text-foreground' : 'text-muted-foreground/50')}>
                    {s === 1 ? 'Your Info' : s === 2 ? 'Work Details' : 'Your Manager'}
                  </span>
                  {s < 3 && (
                    <div className={cn('flex-1 h-px', step > s ? 'bg-indigo-500' : 'bg-border')} />
                  )}
                </div>
              ))}
            </div>

            {/* Heading */}
            <div className="mb-6">
              <h1 className="text-xl font-bold text-foreground">
                {step === 1 ? 'Create your account' :
                 step === 2 ? 'Your work details' :
                              'Choose your manager'}
              </h1>
              <p className="text-sm text-muted-foreground mt-1">
                {step === 1 ? 'Step 1 of 3 — Personal information' :
                 step === 2 ? 'Step 2 of 3 — Role & department' :
                              'Step 3 of 3 — Account pending approval after selection'}
              </p>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">

              {/* ── Step 1 ── */}
              {step === 1 && (
                <>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1.5">
                      <label className="text-sm font-medium text-foreground">First Name</label>
                      <input value={form.firstName} onChange={e => f('firstName', e.target.value)}
                        className={inputClass} placeholder="Aryan" required />
                    </div>
                    <div className="space-y-1.5">
                      <label className="text-sm font-medium text-foreground">Last Name</label>
                      <input value={form.lastName} onChange={e => f('lastName', e.target.value)}
                        className={inputClass} placeholder="Singh" required />
                    </div>
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-sm font-medium text-foreground">Work Email</label>
                    <input type="email" value={form.email} onChange={e => f('email', e.target.value)}
                      className={inputClass} placeholder="you@company.com" required />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-sm font-medium text-foreground">Password</label>
                    <div className="relative">
                      <input type={showPass ? 'text' : 'password'} value={form.password}
                        onChange={e => f('password', e.target.value)}
                        className={cn(inputClass, 'pr-11')}
                        placeholder="Minimum 8 characters" required minLength={8} />
                      <button type="button" onClick={() => setShowPass(!showPass)}
                        className="absolute right-3.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors">
                        {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>
                </>
              )}

              {/* ── Step 2 ── */}
              {step === 2 && (
                <>
                  <div className="space-y-2">
                    <label className="text-sm font-medium text-foreground">Your Role</label>
                    <div className="grid grid-cols-2 gap-2">
                      {ROLES.map(r => (
                        <button key={r} type="button" onClick={() => f('role', r)}
                          className={cn(
                            'p-3 rounded-xl border text-sm font-medium transition-all',
                            form.role === r
                              ? 'border-indigo-500/50 text-indigo-600 dark:text-indigo-300 bg-indigo-500/8'
                              : 'border-border text-muted-foreground hover:border-indigo-500/30 hover:text-foreground bg-background',
                          )}>
                          {r}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm font-medium text-foreground">Department</label>
                    <div className="grid grid-cols-2 gap-2">
                      {DEPARTMENTS.slice(0, 6).map(d => (
                        <button key={d} type="button" onClick={() => f('department', d)}
                          className={cn(
                            'p-2.5 rounded-xl border text-sm transition-all',
                            form.department === d
                              ? 'border-indigo-500/50 text-indigo-600 dark:text-indigo-300 bg-indigo-500/8'
                              : 'border-border text-muted-foreground hover:border-indigo-500/30 hover:text-foreground bg-background',
                          )}>
                          {d}
                        </button>
                      ))}
                    </div>
                  </div>
                </>
              )}

              {/* ── Step 3 ── */}
              {step === 3 && (
                <div className="space-y-2">
                  <label className="text-sm font-medium text-foreground">Select Your Manager</label>
                  <p className="text-xs text-muted-foreground">Your account will be activated once they approve it.</p>
                  {managers.length === 0 ? (
                    <div className="text-muted-foreground text-sm py-6 text-center">
                      <div className="w-5 h-5 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin mx-auto mb-2" />
                      Loading managers…
                    </div>
                  ) : (
                    <div className="space-y-2 max-h-60 overflow-y-auto">
                      {managers.map(m => (
                        <button key={m.id} type="button" onClick={() => f('managerId', m.id)}
                          className={cn(
                            'w-full text-left p-3 rounded-xl border transition-all',
                            form.managerId === m.id
                              ? 'border-indigo-500/50 bg-indigo-500/8'
                              : 'border-border hover:border-indigo-500/30 bg-background hover:bg-muted/30',
                          )}>
                          <div className="flex items-center gap-3">
                            <div className="w-8 h-8 rounded-xl flex items-center justify-center text-xs font-bold text-white flex-shrink-0"
                              style={{ background: 'linear-gradient(135deg,#6366f1,#8b5cf6)' }}>
                              {m.firstName[0]}{m.lastName[0]}
                            </div>
                            <div className="flex-1 min-w-0">
                              <div className="text-sm font-medium text-foreground">
                                {m.firstName} {m.lastName}
                              </div>
                              <div className="text-xs text-muted-foreground capitalize">
                                {m.role}{m.department ? ` · ${m.department.name}` : ''}
                              </div>
                            </div>
                            {form.managerId === m.id && (
                              <Check className="w-4 h-4 text-indigo-500 flex-shrink-0" />
                            )}
                          </div>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* Error */}
              {error && (
                <div className="flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-destructive/8 border border-destructive/20 text-destructive text-sm">
                  <span>⚠</span> {error}
                </div>
              )}

              {/* Actions */}
              <div className="flex items-center gap-3 pt-1">
                {step > 1 && (
                  <button type="button" onClick={() => setStep(step - 1)}
                    className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-border text-sm text-muted-foreground hover:text-foreground hover:bg-muted transition-all">
                    <ChevronLeft className="w-4 h-4" /> Back
                  </button>
                )}
                <button type="submit"
                  disabled={loading || (step === 3 && !form.managerId)}
                  className="flex-1 h-11 rounded-xl text-sm font-semibold text-white flex items-center justify-center gap-2 transition-all hover:opacity-90 active:scale-[0.98] disabled:opacity-55 disabled:cursor-not-allowed"
                  style={{ background: 'linear-gradient(135deg,#6366f1,#7c3aed)', boxShadow: '0 4px 20px rgba(99,102,241,0.25)' }}>
                  {loading ? (
                    <><Loader2 className="w-4 h-4 animate-spin" /> Creating account…</>
                  ) : step < 3 ? (
                    <>Continue <ArrowRight className="w-4 h-4" /></>
                  ) : (
                    <>Create Account <ArrowRight className="w-4 h-4" /></>
                  )}
                </button>
              </div>
            </form>

            <p className="mt-5 text-center text-sm text-muted-foreground">
              Already have an account?{' '}
              <Link href="/login" className="font-semibold text-primary hover:underline underline-offset-4">
                Sign in
              </Link>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
