'use client';

import { useState, useEffect, useCallback } from 'react';
import { useSimRefresh } from '@/hooks/useSimRefresh';
import {
  Users, AlertTriangle, CheckSquare, Zap, Search,
  UserMinus, UserPlus, X, Loader2, LayoutGrid, List,
  Mail, Building2, Shield,
} from 'lucide-react';
import { Topbar } from '@/components/layout/Topbar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

// ── Types ─────────────────────────────────────────────────────────────────────

interface TeamMember {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  role: string;
  department?: { name: string } | null;
  skills: { skill: { name: string; category: string } }[];
  tasksAssigned: { id: string }[];
  burnoutSnapshots: { riskBand: string; riskScore: number; contributingFactors?: Record<string, number> | null }[];
}

interface AvailableUser {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  role: string;
  department?: { name: string } | null;
  manager?: { firstName: string; lastName: string } | null;
}

interface CurrentUser { id: string; role: string; }

// ── Visual helpers ────────────────────────────────────────────────────────────

const AVATAR_COLORS = ['#6366f1','#10b981','#f59e0b','#3b82f6','#8b5cf6','#ef4444','#06b6d4','#ec4899'];
const avatarColor   = (id: string) => AVATAR_COLORS[id.charCodeAt(id.length - 1) % AVATAR_COLORS.length];
const initials      = (f: string, l: string) => `${f[0] ?? ''}${l[0] ?? ''}`.toUpperCase();

const riskCfg = {
  low:      { label: 'Low',      color: '#10b981', textClass: 'text-emerald-600', bgClass: 'bg-emerald-500/10', borderClass: 'border-emerald-500/20' },
  medium:   { label: 'Medium',   color: '#f59e0b', textClass: 'text-amber-600',   bgClass: 'bg-amber-500/10',   borderClass: 'border-amber-500/20'   },
  high:     { label: 'High',     color: '#f97316', textClass: 'text-orange-600',  bgClass: 'bg-orange-500/10',  borderClass: 'border-orange-500/20'  },
  critical: { label: 'Critical', color: '#ef4444', textClass: 'text-red-600',     bgClass: 'bg-red-500/10',     borderClass: 'border-red-500/30'     },
};
type RiskBand = keyof typeof riskCfg;

const roleCfg: Record<string, { label: string; color: string; bg: string }> = {
  employee:  { label: 'Employee',  color: 'text-blue-600',   bg: 'bg-blue-500/10'    },
  manager:   { label: 'Manager',   color: 'text-indigo-600', bg: 'bg-indigo-500/10'  },
  admin:     { label: 'Admin',     color: 'text-red-600',    bg: 'bg-red-500/10'     },
  executive: { label: 'Executive', color: 'text-amber-600',  bg: 'bg-amber-500/10'   },
};

function taskLoadColor(n: number) {
  if (n >= 8) return 'text-red-500';
  if (n >= 5) return 'text-amber-500';
  return 'text-emerald-500';
}

// ── Burnout gauge ─────────────────────────────────────────────────────────────

function BurnoutGauge({ score, band }: { score: number; band: RiskBand }) {
  const cfg = riskCfg[band] ?? riskCfg.low;
  return (
    <div>
      <div className="flex items-center justify-between text-xs mb-1.5">
        <span className="text-muted-foreground font-medium">Burnout Risk</span>
        <span className={cn('font-semibold', cfg.textClass)}>{cfg.label} · {score}/100</span>
      </div>
      <div className="h-2 rounded-full bg-muted overflow-hidden">
        <div className="h-full rounded-full transition-all duration-500"
          style={{ width: `${score}%`, background: cfg.color }} />
      </div>
    </div>
  );
}

// ── Member Card (grid view) ───────────────────────────────────────────────────

function MemberCard({
  member, isManager, currentUserId, removing,
  onRemove,
}: {
  member: TeamMember; isManager: boolean; currentUserId: string;
  removing: boolean; onRemove: () => void;
}) {
  const snap    = member.burnoutSnapshots[0];
  const band    = (snap?.riskBand ?? 'low') as RiskBand;
  const score   = snap?.riskScore ?? 0;
  const rc      = riskCfg[band] ?? riskCfg.low;
  const role    = roleCfg[member.role] ?? roleCfg.employee;
  const isAlert = band === 'high' || band === 'critical';
  const taskCount = member.tasksAssigned.length;

  return (
    <div className={cn(
      'bg-card border rounded-2xl p-5 flex flex-col gap-4 transition-all hover:shadow-md',
      isAlert ? `border-orange-500/30` : 'border-border hover:border-indigo-500/20',
    )}>
      {/* Top: avatar + name + role */}
      <div className="flex items-start gap-3">
        <div className="relative flex-shrink-0">
          <div className="w-12 h-12 rounded-2xl flex items-center justify-center text-sm font-bold text-white"
            style={{ background: avatarColor(member.id) }}>
            {initials(member.firstName, member.lastName)}
          </div>
          {isAlert && (
            <div className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-red-500 flex items-center justify-center">
              <AlertTriangle className="w-2.5 h-2.5 text-white" />
            </div>
          )}
        </div>
        <div className="flex-1 min-w-0">
          <div className="font-semibold text-sm truncate">{member.firstName} {member.lastName}</div>
          <div className="flex items-center gap-1.5 mt-1 flex-wrap">
            <span className={cn('text-[10px] font-semibold px-2 py-0.5 rounded-full', role.bg, role.color)}>
              {role.label}
            </span>
            {member.department && (
              <span className="text-[10px] text-muted-foreground flex items-center gap-1">
                <Building2 className="w-2.5 h-2.5" />{member.department.name}
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Stats row */}
      <div className="grid grid-cols-2 gap-2">
        <div className="rounded-xl bg-muted/40 px-3 py-2">
          <div className={cn('text-sm font-bold', taskLoadColor(taskCount))}>{taskCount}</div>
          <div className="text-[10px] text-muted-foreground mt-0.5">Active Tasks</div>
        </div>
        <div className="rounded-xl bg-muted/40 px-3 py-2">
          <div className="text-sm font-bold text-indigo-500">{member.skills.length}</div>
          <div className="text-[10px] text-muted-foreground mt-0.5">Skills</div>
        </div>
      </div>

      {/* Burnout gauge */}
      <BurnoutGauge score={score} band={band} />

      {/* Top skills */}
      {member.skills.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {member.skills.slice(0, 4).map((s, i) => (
            <span key={i}
              className="text-[10px] px-2 py-0.5 rounded-lg bg-muted/60 text-muted-foreground font-medium border border-border/50">
              {s.skill.name}
            </span>
          ))}
          {member.skills.length > 4 && (
            <span className="text-[10px] px-2 py-0.5 rounded-lg bg-muted text-muted-foreground">
              +{member.skills.length - 4} more
            </span>
          )}
        </div>
      )}

      {/* Email + actions */}
      <div className="flex items-center gap-2 pt-1 border-t border-border/50">
        <div className="flex items-center gap-1 text-[11px] text-muted-foreground flex-1 min-w-0 truncate">
          <Mail className="w-3 h-3 flex-shrink-0" />
          <span className="truncate">{member.email}</span>
        </div>
        {isManager && currentUserId !== member.id && (
          <button
            onClick={onRemove}
            disabled={removing}
            className="flex items-center gap-1 text-[11px] font-medium text-red-500/70 hover:text-red-500 transition-colors disabled:opacity-40 flex-shrink-0"
          >
            {removing ? <Loader2 className="w-3 h-3 animate-spin" /> : <UserMinus className="w-3 h-3" />}
            Remove
          </button>
        )}
      </div>
    </div>
  );
}

// ── Member Row (list view) ────────────────────────────────────────────────────

function MemberRow({
  member, isManager, currentUserId, removing, onRemove,
}: {
  member: TeamMember; isManager: boolean; currentUserId: string;
  removing: boolean; onRemove: () => void;
}) {
  const snap  = member.burnoutSnapshots[0];
  const band  = (snap?.riskBand ?? 'low') as RiskBand;
  const score = snap?.riskScore ?? 0;
  const rc    = riskCfg[band] ?? riskCfg.low;
  const role  = roleCfg[member.role] ?? roleCfg.employee;
  const taskCount = member.tasksAssigned.length;

  return (
    <div className="flex items-center gap-4 px-4 py-3.5 border-b border-border/50 last:border-0 hover:bg-muted/30 transition-colors">
      {/* Avatar */}
      <div className="relative flex-shrink-0">
        <div className="w-9 h-9 rounded-xl flex items-center justify-center text-xs font-bold text-white"
          style={{ background: avatarColor(member.id) }}>
          {initials(member.firstName, member.lastName)}
        </div>
        {(band === 'high' || band === 'critical') && (
          <div className="absolute -top-0.5 -right-0.5 w-3 h-3 rounded-full bg-red-500" />
        )}
      </div>

      {/* Name + role */}
      <div className="flex-1 min-w-0">
        <div className="text-sm font-semibold truncate">{member.firstName} {member.lastName}</div>
        <div className="text-xs text-muted-foreground capitalize">
          {member.role}{member.department ? ` · ${member.department.name}` : ''}
        </div>
      </div>

      {/* Role badge */}
      <span className={cn('hidden sm:inline text-[10px] font-semibold px-2 py-0.5 rounded-full flex-shrink-0', role.bg, role.color)}>
        {role.label}
      </span>

      {/* Tasks */}
      <div className="hidden md:flex items-center gap-1 w-20 flex-shrink-0">
        <CheckSquare className="w-3.5 h-3.5 text-muted-foreground" />
        <span className={cn('text-sm font-semibold', taskLoadColor(taskCount))}>{taskCount}</span>
        <span className="text-xs text-muted-foreground">tasks</span>
      </div>

      {/* Skill chips */}
      <div className="hidden lg:flex items-center gap-1 w-56 flex-shrink-0 overflow-hidden">
        {member.skills.slice(0, 3).map((s, i) => (
          <span key={i} className="text-[10px] px-2 py-0.5 rounded-md bg-muted text-muted-foreground whitespace-nowrap">
            {s.skill.name}
          </span>
        ))}
        {member.skills.length > 3 && (
          <span className="text-[10px] text-muted-foreground">+{member.skills.length - 3}</span>
        )}
      </div>

      {/* Risk gauge (mini) */}
      <div className="hidden md:block w-28 flex-shrink-0">
        <div className="flex items-center justify-between text-[10px] mb-1">
          <span className={cn('font-semibold', rc.textClass)}>{rc.label}</span>
          <span className="text-muted-foreground">{score}</span>
        </div>
        <div className="h-1.5 rounded-full bg-muted overflow-hidden">
          <div className="h-full rounded-full" style={{ width: `${score}%`, background: rc.color }} />
        </div>
      </div>

      {/* Remove */}
      {isManager && currentUserId !== member.id && (
        <button
          onClick={onRemove}
          disabled={removing}
          className="hidden sm:flex items-center gap-1 text-xs text-red-500/60 hover:text-red-500 transition-colors disabled:opacity-40 flex-shrink-0"
        >
          {removing ? <Loader2 className="w-3 h-3 animate-spin" /> : <UserMinus className="w-3 h-3" />}
          Remove
        </button>
      )}
    </div>
  );
}

// ── Page ──────────────────────────────────────────────────────────────────────

type ViewMode   = 'grid' | 'list';
type RiskFilter = 'all' | 'at_risk';
type RoleFilter = 'all' | 'employee' | 'manager' | 'admin';

export default function TeamPage() {
  const [currentUser,    setCurrentUser]    = useState<CurrentUser | null>(null);
  const [team,           setTeam]           = useState<TeamMember[]>([]);
  const [search,         setSearch]         = useState('');
  const [loading,        setLoading]        = useState(true);
  const [view,           setView]           = useState<ViewMode>('grid');
  const [riskFilter,     setRiskFilter]     = useState<RiskFilter>('all');
  const [roleFilter,     setRoleFilter]     = useState<RoleFilter>('all');
  const [actionLoading,  setActionLoading]  = useState<string | null>(null);
  const [showAddDialog,  setShowAddDialog]  = useState(false);
  const [availableUsers, setAvailableUsers] = useState<AvailableUser[]>([]);
  const [availableSearch,setAvailableSearch]= useState('');
  const [availableLoading,setAvailableLoading]=useState(false);
  const [addLoading,     setAddLoading]     = useState<string | null>(null);

  const fetchCurrentUser = useCallback(async () => {
    const r = await fetch('/api/auth/me');
    if (r.ok) setCurrentUser(await r.json());
  }, []);

  const fetchTeam = useCallback(async () => {
    if (!currentUser) return;
    setLoading(true);
    try {
      const p = new URLSearchParams();
      if (['manager','admin','executive'].includes(currentUser.role)) p.set('managerId', currentUser.id);
      if (search) p.set('search', search);
      const r    = await fetch(`/api/users?${p}`);
      const data = await r.json();
      setTeam(Array.isArray(data) ? data : []);
    } finally { setLoading(false); }
  }, [currentUser, search]);

  const fetchAvailable = useCallback(async () => {
    setAvailableLoading(true);
    try {
      const r = await fetch('/api/users/available');
      if (r.ok) setAvailableUsers(await r.json());
    } finally { setAvailableLoading(false); }
  }, []);

  useEffect(() => { fetchCurrentUser(); }, [fetchCurrentUser]);
  useEffect(() => { if (currentUser) fetchTeam(); }, [currentUser, fetchTeam]);
  useSimRefresh(fetchTeam);

  const addToTeam = async (uid: string) => {
    setAddLoading(uid);
    try {
      await fetch(`/api/users/${uid}/allocate`, { method: 'POST' });
      await Promise.all([fetchAvailable(), fetchTeam()]);
    } finally { setAddLoading(null); }
  };

  const remove = async (member: TeamMember) => {
    if (!confirm(`Remove ${member.firstName} ${member.lastName} from your team?`)) return;
    setActionLoading(member.id);
    try {
      await fetch(`/api/users/${member.id}/deallocate`, { method: 'POST' });
      await fetchTeam();
    } finally { setActionLoading(null); }
  };

  const isManager = !!currentUser && ['manager','admin','executive'].includes(currentUser.role);

  // Apply filters
  const visible = team.filter(m => {
    if (riskFilter === 'at_risk') {
      const b = m.burnoutSnapshots[0]?.riskBand;
      if (b !== 'high' && b !== 'critical') return false;
    }
    if (roleFilter !== 'all' && m.role !== roleFilter) return false;
    return true;
  });

  const atRisk = team.filter(m => {
    const b = m.burnoutSnapshots[0]?.riskBand;
    return b === 'high' || b === 'critical';
  });

  const totalTasks  = team.reduce((s, m) => s + m.tasksAssigned.length, 0);
  const totalSkills = new Set(team.flatMap(m => m.skills.map(s => s.skill.name))).size;
  const avgRisk     = team.length > 0
    ? Math.round(team.reduce((s, m) => s + (m.burnoutSnapshots[0]?.riskScore ?? 0), 0) / team.length)
    : 0;

  const filteredAvailable = availableUsers.filter(u =>
    `${u.firstName} ${u.lastName} ${u.email}`.toLowerCase().includes(availableSearch.toLowerCase())
  );

  return (
    <div>
      <Topbar title="Team" />
      <div className="p-6 space-y-6">

        {/* ── Stats ──────────────────────────────────────────────────────── */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            { label: 'Team Size',       value: team.length,  sub: 'active members',     icon: Users,         color: 'text-indigo-500',  bg: 'bg-indigo-500/10'  },
            { label: 'Active Tasks',    value: totalTasks,   sub: 'across all members',  icon: CheckSquare,   color: 'text-blue-500',    bg: 'bg-blue-500/10'    },
            { label: 'At Risk',         value: atRisk.length,sub: 'high/critical burnout',icon: AlertTriangle,color: atRisk.length > 0 ? 'text-red-500' : 'text-muted-foreground', bg: atRisk.length > 0 ? 'bg-red-500/10' : 'bg-muted' },
            { label: 'Unique Skills',   value: totalSkills,  sub: 'across the team',     icon: Zap,           color: 'text-emerald-500', bg: 'bg-emerald-500/10' },
          ].map(s => (
            <div key={s.label} className={cn('bg-card border rounded-2xl p-5', s.label === 'At Risk' && atRisk.length > 0 ? 'border-red-500/25' : 'border-border')}>
              <div className="flex items-center justify-between mb-3">
                <span className="text-muted-foreground text-sm">{s.label}</span>
                <div className={cn('p-2 rounded-xl', s.bg)}>
                  <s.icon className={cn('w-4 h-4', s.color)} />
                </div>
              </div>
              <div className={cn('text-2xl font-bold', s.color)}>{s.value}</div>
              <div className="text-xs text-muted-foreground mt-1">{s.sub}</div>
            </div>
          ))}
        </div>

        {/* ── Burnout alert banner ────────────────────────────────────────── */}
        {atRisk.length > 0 && (
          <div className="rounded-2xl border border-red-500/25 bg-red-500/5 p-5">
            <div className="flex items-center gap-2 mb-4">
              <div className="w-7 h-7 rounded-lg bg-red-500/15 flex items-center justify-center flex-shrink-0">
                <AlertTriangle className="w-4 h-4 text-red-500" />
              </div>
              <div>
                <span className="font-semibold text-red-600 dark:text-red-400 text-sm">
                  Burnout Alert — {atRisk.length} member{atRisk.length !== 1 ? 's' : ''} at elevated risk
                </span>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Consider reducing task load or scheduling 1-on-1 check-ins.
                </p>
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {atRisk.map(m => {
                const snap = m.burnoutSnapshots[0];
                const band = (snap?.riskBand ?? 'high') as RiskBand;
                const cfg  = riskCfg[band];
                return (
                  <div key={m.id} className="flex items-center gap-3 p-3 rounded-xl bg-card border border-red-500/15">
                    <div className="w-9 h-9 rounded-xl flex items-center justify-center text-xs font-bold text-white flex-shrink-0"
                      style={{ background: avatarColor(m.id) }}>
                      {initials(m.firstName, m.lastName)}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="text-sm font-semibold truncate">{m.firstName} {m.lastName}</div>
                      <div className="flex items-center gap-2 mt-1">
                        <div className="flex-1 h-1.5 rounded-full bg-muted overflow-hidden">
                          <div className="h-full rounded-full" style={{ width: `${snap?.riskScore ?? 0}%`, background: cfg.color }} />
                        </div>
                        <span className={cn('text-[10px] font-bold flex-shrink-0', cfg.textClass)}>
                          {snap?.riskScore ?? 0}/100
                        </span>
                      </div>
                    </div>
                    <span className={cn('text-[10px] font-semibold px-2 py-1 rounded-lg border capitalize flex-shrink-0', cfg.bgClass, cfg.textClass, cfg.borderClass)}>
                      {cfg.label}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* ── Toolbar ─────────────────────────────────────────────────────── */}
        <div className="flex items-center gap-3 flex-wrap">
          {/* Search */}
          <div className="relative min-w-48 flex-1 max-w-xs">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground" />
            <input value={search} onChange={e => setSearch(e.target.value)}
              className="w-full pl-8 pr-3 py-2 text-sm bg-background border border-border rounded-xl focus:outline-none focus:ring-2 focus:ring-primary/25"
              placeholder="Search team…" />
          </div>

          {/* Risk filter */}
          <div className="flex items-center gap-1 p-1 rounded-xl bg-muted">
            {(['all','at_risk'] as RiskFilter[]).map(f => (
              <button key={f} onClick={() => setRiskFilter(f)}
                className={cn('px-3 py-1.5 rounded-lg text-xs font-medium transition-all',
                  riskFilter === f ? 'bg-card text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground')}>
                {f === 'all' ? 'All' : '⚠ At Risk'}
              </button>
            ))}
          </div>

          {/* Role filter */}
          <div className="flex items-center gap-1 p-1 rounded-xl bg-muted">
            {(['all','employee','manager'] as RoleFilter[]).map(f => (
              <button key={f} onClick={() => setRoleFilter(f)}
                className={cn('px-3 py-1.5 rounded-lg text-xs font-medium transition-all capitalize',
                  roleFilter === f ? 'bg-card text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground')}>
                {f === 'all' ? 'All Roles' : f}
              </button>
            ))}
          </div>

          {/* View toggle */}
          <div className="flex items-center rounded-xl border border-border overflow-hidden ml-auto">
            <button onClick={() => setView('grid')}
              className={cn('flex items-center justify-center w-8 h-8 transition-colors',
                view === 'grid' ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:bg-muted')}>
              <LayoutGrid className="w-3.5 h-3.5" />
            </button>
            <button onClick={() => setView('list')}
              className={cn('flex items-center justify-center w-8 h-8 transition-colors',
                view === 'list' ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:bg-muted')}>
              <List className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Add member */}
          {isManager && (
            <Button size="sm" onClick={() => { setShowAddDialog(true); setAvailableSearch(''); fetchAvailable(); }}
              className="text-white gap-1.5" style={{ background: 'linear-gradient(135deg,#6366f1,#7c3aed)' }}>
              <UserPlus className="w-4 h-4" /> Add Member
            </Button>
          )}
        </div>

        {/* ── Results count ───────────────────────────────────────────────── */}
        {!loading && (
          <div className="text-xs text-muted-foreground -mt-2">
            Showing {visible.length} of {team.length} member{team.length !== 1 ? 's' : ''}
            {riskFilter !== 'all' || roleFilter !== 'all' ? ' (filtered)' : ''}
          </div>
        )}

        {/* ── Team grid/list ──────────────────────────────────────────────── */}
        {loading ? (
          <div className={view === 'grid'
            ? 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4'
            : 'bg-card border border-border rounded-2xl overflow-hidden'}>
            {view === 'grid' ? [1,2,3].map(i => (
              <div key={i} className="bg-card border border-border rounded-2xl p-5 animate-pulse space-y-3">
                <div className="flex gap-3">
                  <div className="w-12 h-12 rounded-2xl bg-muted flex-shrink-0" />
                  <div className="flex-1 space-y-2">
                    <div className="h-4 bg-muted rounded w-3/4" />
                    <div className="h-3 bg-muted rounded w-1/2" />
                  </div>
                </div>
                <div className="h-2 bg-muted rounded" />
              </div>
            )) : (
              <div className="p-8 text-center text-muted-foreground text-sm">Loading team…</div>
            )}
          </div>
        ) : visible.length === 0 ? (
          <div className="text-center py-16">
            <Users className="w-10 h-10 mx-auto mb-3 text-muted-foreground/30" />
            <p className="text-sm text-muted-foreground">
              {search || riskFilter !== 'all' || roleFilter !== 'all'
                ? 'No members match your filters.'
                : 'No team members yet.'}
            </p>
            {isManager && !search && (
              <Button size="sm" onClick={() => { setShowAddDialog(true); fetchAvailable(); }}
                className="mt-3 text-white text-xs" style={{ background: 'linear-gradient(135deg,#6366f1,#7c3aed)' }}>
                <UserPlus className="w-3.5 h-3.5 mr-1" /> Add first member
              </Button>
            )}
          </div>
        ) : view === 'grid' ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {visible.map(m => (
              <MemberCard key={m.id} member={m} isManager={isManager}
                currentUserId={currentUser?.id ?? ''}
                removing={actionLoading === m.id}
                onRemove={() => remove(m)} />
            ))}
          </div>
        ) : (
          <div className="bg-card border border-border rounded-2xl overflow-hidden">
            {/* List header */}
            <div className="grid grid-cols-[1fr_auto] md:grid-cols-[auto_1fr_auto_auto_auto_auto] gap-4 items-center px-4 py-2.5 border-b border-border bg-muted/30">
              <span className="text-xs font-semibold text-muted-foreground col-span-2 md:col-span-1">Member</span>
              <span className="hidden md:block text-xs font-semibold text-muted-foreground">Role</span>
              <span className="hidden md:block text-xs font-semibold text-muted-foreground">Tasks</span>
              <span className="hidden lg:block text-xs font-semibold text-muted-foreground">Top Skills</span>
              <span className="hidden md:block text-xs font-semibold text-muted-foreground">Burnout</span>
              <span className="hidden sm:block text-xs font-semibold text-muted-foreground"></span>
            </div>
            {visible.map(m => (
              <MemberRow key={m.id} member={m} isManager={isManager}
                currentUserId={currentUser?.id ?? ''}
                removing={actionLoading === m.id}
                onRemove={() => remove(m)} />
            ))}
          </div>
        )}
      </div>

      {/* ── Add Member Dialog ────────────────────────────────────────────── */}
      {showAddDialog && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4">
          <div className="bg-card border border-border rounded-2xl w-full max-w-md shadow-2xl">
            <div className="flex items-center justify-between px-5 py-4 border-b border-border">
              <div>
                <h3 className="font-semibold">Add Team Member</h3>
                <p className="text-xs text-muted-foreground mt-0.5">Select an employee to add to your team</p>
              </div>
              <button onClick={() => setShowAddDialog(false)}
                className="text-muted-foreground hover:text-foreground transition-colors">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 border-b border-border">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground" />
                <input value={availableSearch} onChange={e => setAvailableSearch(e.target.value)}
                  autoFocus
                  className="w-full pl-8 pr-3 py-2 text-sm border border-border rounded-xl bg-background focus:outline-none focus:ring-2 focus:ring-primary/25"
                  placeholder="Search by name or email…" />
              </div>
            </div>

            <div className="max-h-72 overflow-y-auto">
              {availableLoading ? (
                <div className="flex items-center justify-center py-10 gap-2 text-muted-foreground text-sm">
                  <Loader2 className="w-4 h-4 animate-spin" /> Loading…
                </div>
              ) : filteredAvailable.length === 0 ? (
                <div className="py-10 text-center text-muted-foreground text-sm">
                  {availableSearch ? `No results for "${availableSearch}"` : 'No unallocated employees available'}
                </div>
              ) : (
                <div className="p-2 space-y-1">
                  {filteredAvailable.map(u => (
                    <div key={u.id}
                      className="flex items-center gap-3 p-3 rounded-xl hover:bg-muted/50 transition-colors">
                      <div className="w-9 h-9 rounded-xl flex items-center justify-center text-xs font-bold text-white flex-shrink-0"
                        style={{ background: avatarColor(u.id) }}>
                        {initials(u.firstName, u.lastName)}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="text-sm font-medium">{u.firstName} {u.lastName}</div>
                        <div className="text-xs text-muted-foreground capitalize">
                          {u.role}{u.department ? ` · ${u.department.name}` : ''}
                        </div>
                      </div>
                      <Button size="sm"
                        onClick={() => addToTeam(u.id)}
                        disabled={addLoading === u.id}
                        className="h-7 text-xs text-white gap-1 flex-shrink-0"
                        style={{ background: '#6366f1' }}>
                        {addLoading === u.id
                          ? <Loader2 className="w-3 h-3 animate-spin" />
                          : <><UserPlus className="w-3 h-3" /> Add</>}
                      </Button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="p-4 border-t border-border flex justify-end">
              <Button variant="outline" size="sm" onClick={() => setShowAddDialog(false)}>Done</Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
