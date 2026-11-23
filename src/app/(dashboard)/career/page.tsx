'use client';

import { useState, useEffect } from 'react';
import {
  TrendingUp, ArrowRight, Clock, CheckCircle2, Circle,
  Database, Layers, Info,
} from 'lucide-react';
import {
  RadarChart, PolarGrid, PolarAngleAxis, Radar, ResponsiveContainer
} from 'recharts';
import { Topbar } from '@/components/layout/Topbar';
import { cn } from '@/lib/utils';
import { Badge } from '@/components/ui/badge';

// ── Types ─────────────────────────────────────────────────────────────────────

interface MeSkill {
  id: string; skillId: string; skillName: string;
  category: string; proficiency: number; source: string;
  verified: boolean; endorsements: number; lastUsed: string | null;
}

interface MeResponse {
  id: string; firstName: string; lastName: string;
  email: string; role: string;
  department: { name: string } | null;
  manager: { id: string; firstName: string; lastName: string } | null;
  bio: string | null; location: string | null;
  skills: MeSkill[];
  burnoutSnapshot: { riskScore: number; riskBand: string; weekStart: string } | null;
}

// ── Curated career paths (role definitions, NOT from DB) ─────────────────────
// The skill gap analysis IS real — it compares these requirements against
// the user's actual proficiency levels from their profile.

const TARGET_ROLES = [
  {
    id: 'r1',
    title: 'Senior Full-Stack Engineer',
    department: 'Engineering',
    estimatedWeeks: 8,
    description: 'Owns end-to-end feature delivery across frontend, backend, and cloud infrastructure.',
    requiredSkills: [
      { name: 'React',          required: 5 },
      { name: 'TypeScript',     required: 4 },
      { name: 'Node.js',        required: 4 },
      { name: 'System Design',  required: 4 },
      { name: 'AWS',            required: 3 },
      { name: 'PostgreSQL',     required: 3 },
    ],
    milestones: [
      { week: '1–2', label: 'Complete AWS Cloud Practitioner',          type: 'certification' },
      { week: '3–4', label: 'Lead a cross-functional system design',    type: 'experience'    },
      { week: '5–6', label: 'Deploy a full feature end-to-end solo',   type: 'experience'    },
      { week: '7–8', label: 'AWS Solutions Architect Associate',        type: 'certification' },
    ],
  },
  {
    id: 'r2',
    title: 'Tech Lead / Engineering Manager',
    department: 'Engineering',
    estimatedWeeks: 24,
    description: 'Guides a team of engineers technically, owns delivery timelines and hiring.',
    requiredSkills: [
      { name: 'Leadership',     required: 5 },
      { name: 'System Design',  required: 5 },
      { name: 'Communication',  required: 4 },
      { name: 'Node.js',        required: 4 },
      { name: 'React',          required: 3 },
    ],
    milestones: [
      { week: '1–4',   label: 'Mentor two junior engineers for a sprint', type: 'experience'    },
      { week: '5–8',   label: 'Lead a project end-to-end as tech owner', type: 'experience'    },
      { week: '9–16',  label: 'Engineering Management Fundamentals',      type: 'course'        },
      { week: '17–24', label: 'Run one full quarterly planning cycle',     type: 'experience'    },
    ],
  },
];

const TYPE_STYLE: Record<string, string> = {
  certification: 'bg-amber-500/10 text-amber-600',
  experience:    'bg-blue-500/10 text-blue-600',
  course:        'bg-purple-500/10 text-purple-600',
};

// ── Helpers ───────────────────────────────────────────────────────────────────

function computeMatchScore(userSkills: MeSkill[], requiredSkills: { name: string; required: number }[]): number {
  if (requiredSkills.length === 0) return 0;
  const met = requiredSkills.filter(req => {
    const real = userSkills.find(s => s.skillName === req.name);
    return (real?.proficiency ?? 0) >= req.required;
  }).length;
  return Math.round((met / requiredSkills.length) * 100);
}

// ── Page ──────────────────────────────────────────────────────────────────────

export default function CareerPage() {
  const [user,          setUser]         = useState<MeResponse | null>(null);
  const [selectedRoleId,setSelectedRoleId]= useState<string>('r1');
  const [doneKeys,      setDoneKeys]      = useState<Set<string>>(new Set());
  const [showDataInfo,  setShowDataInfo]  = useState(false);

  // Load from localStorage on mount (after hydration)
  useEffect(() => {
    const saved = localStorage.getItem('sf-career-role');
    if (saved) setSelectedRoleId(saved);
    const milestones = localStorage.getItem('sf-career-milestones');
    if (milestones) setDoneKeys(new Set(JSON.parse(milestones)));
  }, []);

  useEffect(() => {
    fetch('/api/auth/me').then(r => r.ok ? r.json() : null).then(setUser);
  }, []);

  const selectedRole = TARGET_ROLES.find(r => r.id === selectedRoleId) ?? TARGET_ROLES[0];

  const selectRole = (id: string) => {
    setSelectedRoleId(id);
    localStorage.setItem('sf-career-role', id);
  };

  const toggleMilestone = (key: string) => {
    setDoneKeys(prev => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key); else next.add(key);
      localStorage.setItem('sf-career-milestones', JSON.stringify([...next]));
      return next;
    });
  };

  // ── Computed from REAL user skills ─────────────────────────────────────────

  const matchScore = user ? computeMatchScore(user.skills, selectedRole.requiredSkills) : null;

  const enrichedSkills = selectedRole.requiredSkills.map(req => {
    const real    = user?.skills.find(s => s.skillName === req.name);
    const current = real?.proficiency ?? 0;
    return { name: req.name, current, required: req.required, met: current >= req.required };
  });

  const gapSkills = enrichedSkills.filter(s => !s.met);
  const metSkills = enrichedSkills.filter(s => s.met);

  const skillScore = user && user.skills.length > 0
    ? Math.round((user.skills.reduce((s, sk) => s + sk.proficiency, 0) / (user.skills.length * 5)) * 100)
    : 0;

  const currentRadar = user ? user.skills.slice(0, 7).map(s => ({
    skill:   s.skillName.split('/')[0].substring(0, 9),
    current: (s.proficiency / 5) * 100,
    target:  s.skillName === 'System Design' ? 80 : s.skillName === 'AWS' ? 60 : (s.proficiency / 5) * 100,
  })) : [];

  const capitalize = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

  const doneMilestones = selectedRole.milestones.filter(m =>
    doneKeys.has(`${selectedRole.id}-${m.week}`)
  ).length;

  return (
    <div>
      <Topbar title="Career Path" />
      <div className="p-6 space-y-6">

        {/* ── Data transparency notice ──────────────────────────────────── */}
        <div className="flex items-start gap-3 px-4 py-3 rounded-xl bg-muted/40 border border-border">
          <Info className="w-4 h-4 text-muted-foreground flex-shrink-0 mt-0.5" />
          <div className="text-xs text-muted-foreground leading-relaxed">
            <span className="font-medium text-foreground">What's real vs curated: </span>
            <span className="inline-flex items-center gap-1 mr-2">
              <Database className="w-3 h-3 text-emerald-500" />
              <span className="text-emerald-600 font-medium">Live DB</span>
            </span>
            Skill radar, score, gap analysis — pulled from your actual skill profile.
            {' · '}
            <span className="inline-flex items-center gap-1 mr-2">
              <Layers className="w-3 h-3 text-blue-500" />
              <span className="text-blue-600 font-medium">Curated</span>
            </span>
            Role definitions, skill requirements, milestones — defined by the platform.
            {' · '}Milestone progress is saved in your browser.
          </div>
        </div>

        {/* ── Current position banner ───────────────────────────────────── */}
        <div className="relative overflow-hidden rounded-2xl p-6"
          style={{ background: 'linear-gradient(135deg, oklch(0.25 0.10 264), oklch(0.18 0.08 280))' }}>
          <div className="absolute top-0 right-0 w-48 h-48 opacity-10 blur-3xl rounded-full"
            style={{ background: 'radial-gradient(circle, #a78bfa, transparent)' }} />
          <div className="relative flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <div className="text-white/50 text-xs uppercase tracking-wider mb-1 flex items-center gap-1.5">
                <Database className="w-3 h-3 text-emerald-400" /> From your profile
              </div>
              <div className="text-2xl font-bold text-white mb-1">
                {user ? capitalize(user.role) : '—'}
              </div>
              <div className="text-white/55 text-sm">
                {user
                  ? [user.department?.name, user.location, `${user.skills.length} skills`].filter(Boolean).join(' · ')
                  : 'Loading…'}
              </div>
            </div>
            <div className="flex items-center gap-6">
              <div className="text-center">
                <div className="text-3xl font-bold text-white tabular-nums">{user ? skillScore : '—'}</div>
                <div className="text-white/50 text-xs mt-0.5">Skill Score</div>
              </div>
              <ArrowRight className="w-5 h-5 text-white/30" />
              <div className="text-center">
                <div className="text-3xl font-bold text-indigo-300 tabular-nums">
                  {matchScore !== null ? `${matchScore}%` : '—'}
                </div>
                <div className="text-white/50 text-xs mt-0.5">Role Match</div>
              </div>
            </div>
          </div>
        </div>

        {/* ── Career path selector ─────────────────────────────────────── */}
        <div>
          <div className="flex items-center gap-2 mb-3">
            <TrendingUp className="w-4 h-4 text-indigo-500" />
            <h3 className="font-semibold text-sm">Career Paths</h3>
            <span className="text-[10px] px-2 py-0.5 rounded-full bg-blue-500/10 text-blue-600 font-medium flex items-center gap-1">
              <Layers className="w-2.5 h-2.5" /> Role definitions curated
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {TARGET_ROLES.map(role => {
              const ms = user ? computeMatchScore(user.skills, role.requiredSkills) : null;
              return (
                <button key={role.id} onClick={() => selectRole(role.id)}
                  className={cn(
                    'p-4 rounded-2xl border text-left transition-all',
                    selectedRoleId === role.id
                      ? 'border-indigo-500/40 bg-indigo-500/5 shadow-sm'
                      : 'border-border hover:border-indigo-500/20 hover:bg-muted/30',
                  )}>
                  <div className="flex items-start justify-between mb-2 gap-2">
                    <span className="text-sm font-semibold leading-snug">{role.title}</span>
                    <span className={cn(
                      'text-sm font-bold flex-shrink-0',
                      ms !== null && ms >= 80 ? 'text-emerald-600' :
                      ms !== null && ms >= 50 ? 'text-amber-600' : 'text-red-500',
                    )}>
                      {ms !== null ? `${ms}%` : '—'}
                    </span>
                  </div>
                  <p className="text-xs text-muted-foreground mb-2 line-clamp-2">{role.description}</p>
                  <div className="flex items-center gap-3 text-xs text-muted-foreground">
                    <span className="flex items-center gap-1">
                      <Clock className="w-3 h-3" />~{role.estimatedWeeks} weeks
                    </span>
                    {user && (
                      <span className="flex items-center gap-1">
                        <CheckCircle2 className="w-3 h-3 text-emerald-500" />
                        {role.requiredSkills.filter(req => (user.skills.find(s => s.skillName === req.name)?.proficiency ?? 0) >= req.required).length}/{role.requiredSkills.length} skills met
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* ── Skill gap analysis (REAL) + radar ────────────────────────── */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">

          {/* Radar */}
          <div className="bg-card border border-border rounded-2xl p-5">
            <div className="flex items-center justify-between mb-3">
              <h3 className="font-semibold text-sm">Skill Radar</h3>
              <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-600 font-medium flex items-center gap-1">
                <Database className="w-2.5 h-2.5" /> Live from profile
              </span>
            </div>
            {user ? (
              <ResponsiveContainer width="100%" height={220}>
                <RadarChart data={currentRadar}>
                  <PolarGrid stroke="hsl(var(--border))" />
                  <PolarAngleAxis dataKey="skill" tick={{ fill: 'hsl(var(--muted-foreground))', fontSize: 10 }} />
                  <Radar name="Target"  dataKey="target"  fill="#10b981" fillOpacity={0.08} stroke="#10b981" strokeWidth={1.5} strokeDasharray="4 4" />
                  <Radar name="Current" dataKey="current" fill="#6366f1" fillOpacity={0.2}  stroke="#6366f1" strokeWidth={2}   dot={{ r: 3, fill: '#6366f1' }} />
                </RadarChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-[220px] flex items-center justify-center">
                <div className="w-6 h-6 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin" />
              </div>
            )}
            <div className="flex items-center gap-4 justify-center mt-2">
              <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <div className="w-3 h-0.5 bg-indigo-500 rounded" /> Your skills
              </div>
              <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <div className="w-6 border-t-2 border-dashed border-emerald-500" /> Target level
              </div>
            </div>
          </div>

          {/* Gap analysis */}
          <div className="bg-card border border-border rounded-2xl p-5">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-semibold text-sm">Skills Assessment</h3>
              <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-600 font-medium flex items-center gap-1">
                <Database className="w-2.5 h-2.5" /> Live from profile
              </span>
            </div>

            {/* Progress summary */}
            <div className="flex items-center gap-3 mb-4 p-3 rounded-xl bg-muted/40">
              <div className="flex-1 h-2 rounded-full bg-muted overflow-hidden">
                <div className="h-full rounded-full bg-indigo-500 transition-all"
                  style={{ width: `${matchScore ?? 0}%` }} />
              </div>
              <span className="text-sm font-bold text-foreground whitespace-nowrap">
                {metSkills.length} / {enrichedSkills.length} met
              </span>
            </div>

            {gapSkills.length > 0 && (
              <div className="mb-4">
                <div className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2.5">
                  Gaps to Close ({gapSkills.length})
                </div>
                <div className="space-y-2.5">
                  {gapSkills.map(s => (
                    <div key={s.name} className="flex items-center gap-3">
                      <div className="w-2 h-2 rounded-full bg-red-400 flex-shrink-0" />
                      <div className="flex-1">
                        <div className="flex justify-between text-xs mb-1">
                          <span className="font-medium">{s.name}</span>
                          <span className="text-muted-foreground">
                            {s.current > 0 ? `${s.current}/5` : 'Not in profile'} → needs {s.required}/5
                          </span>
                        </div>
                        <div className="h-1.5 rounded-full bg-muted relative overflow-hidden">
                          <div className="h-full rounded-full bg-indigo-500/40 absolute inset-y-0 left-0"
                            style={{ width: `${(s.required / 5) * 100}%` }} />
                          <div className="h-full rounded-full bg-red-400 absolute inset-y-0 left-0"
                            style={{ width: `${(s.current / 5) * 100}%` }} />
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {metSkills.length > 0 && (
              <div>
                <div className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2.5">
                  Already Met ({metSkills.length})
                </div>
                <div className="space-y-1.5">
                  {metSkills.map(s => (
                    <div key={s.name} className="flex items-center gap-2 text-sm">
                      <CheckCircle2 className="w-4 h-4 text-emerald-500 flex-shrink-0" />
                      <span className="flex-1">{s.name}</span>
                      <span className="text-xs text-emerald-600 font-semibold">{s.current}/5</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {!user && (
              <div className="py-8 text-center text-sm text-muted-foreground">Loading skills…</div>
            )}
          </div>
        </div>

        {/* ── Learning path (curated + interactive) ─────────────────────── */}
        <div className="bg-card border border-border rounded-2xl p-5">
          <div className="flex items-center justify-between mb-5">
            <div>
              <h3 className="font-semibold">{selectedRole.estimatedWeeks}-Week Path to {selectedRole.title}</h3>
              <p className="text-xs text-muted-foreground mt-0.5">
                {doneMilestones} of {selectedRole.milestones.length} milestones completed · progress saved in browser
              </p>
            </div>
            <span className="text-[10px] px-2 py-0.5 rounded-full bg-blue-500/10 text-blue-600 font-medium flex items-center gap-1">
              <Layers className="w-2.5 h-2.5" /> Curated roadmap
            </span>
          </div>

          {/* Overall progress bar */}
          <div className="mb-5">
            <div className="h-1.5 rounded-full bg-muted overflow-hidden">
              <div className="h-full rounded-full bg-indigo-500 transition-all duration-500"
                style={{ width: `${selectedRole.milestones.length > 0 ? (doneMilestones / selectedRole.milestones.length) * 100 : 0}%` }} />
            </div>
          </div>

          <div className="relative">
            <div className="absolute left-5 top-4 bottom-4 w-0.5 bg-border" />
            <div className="space-y-3">
              {selectedRole.milestones.map((item) => {
                const key  = `${selectedRole.id}-${item.week}`;
                const done = doneKeys.has(key);
                return (
                  <div key={key} className="flex items-start gap-4 pl-11 relative">
                    {/* Timeline node — click to toggle */}
                    <button
                      onClick={() => toggleMilestone(key)}
                      className={cn(
                        'absolute left-3 top-3 w-5 h-5 rounded-full border-2 flex items-center justify-center transition-all',
                        done
                          ? 'border-emerald-500 bg-emerald-500 hover:bg-emerald-600'
                          : 'border-border bg-background hover:border-indigo-500/60',
                      )}
                      title={done ? 'Mark incomplete' : 'Mark complete'}
                    >
                      {done
                        ? <CheckCircle2 className="w-3 h-3 text-white" />
                        : <Circle className="w-3 h-3 text-muted-foreground/40" />}
                    </button>

                    <div className={cn(
                      'flex-1 p-3 rounded-xl border transition-all cursor-pointer',
                      done ? 'border-emerald-500/20 bg-emerald-500/5' : 'border-border hover:bg-muted/30',
                    )} onClick={() => toggleMilestone(key)}>
                      <div className="flex items-center justify-between gap-2">
                        <span className={cn('text-sm font-medium', done && 'line-through text-muted-foreground')}>
                          {item.label}
                        </span>
                        <div className="flex items-center gap-2 flex-shrink-0">
                          <span className={cn('text-[10px] font-medium px-2 py-0.5 rounded-full', TYPE_STYLE[item.type] ?? 'bg-muted text-muted-foreground')}>
                            {item.type}
                          </span>
                          <span className="text-xs text-muted-foreground">Wk {item.week}</span>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <p className="mt-4 text-xs text-muted-foreground/60 text-center">
            Click any milestone to mark it done. Progress is stored in your browser.
            Go to <strong>My Skills</strong> to improve your proficiency levels.
          </p>
        </div>
      </div>
    </div>
  );
}
