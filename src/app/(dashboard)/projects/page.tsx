'use client';

import { useState, useEffect, useRef } from 'react';
import {
  FolderKanban, Plus, CheckCircle2, TrendingUp, AlertCircle,
  Calendar, X, Pencil, Trash2, ExternalLink, Loader2, Search,
  Clock, UserPlus, ChevronRight,
} from 'lucide-react';
import { Topbar } from '@/components/layout/Topbar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { AppSelect } from '@/components/ui/app-select';
import { cn } from '@/lib/utils';

// ── Types ─────────────────────────────────────────────────────────────────────

interface ProjectMember {
  userId: string; firstName: string; lastName: string; role: string;
}

interface ProjectData {
  id: string; name: string; description: string | null;
  status: 'planning' | 'active' | 'on_hold' | 'completed' | 'archived';
  startDate: string | null; endDate: string | null;
  owner: { id: string; firstName: string; lastName: string };
  members: ProjectMember[];
  tasksTotal: number; tasksCompleted: number;
  teamSize: number; health: 'on_track' | 'at_risk' | 'delayed'; inProgress: number;
}

interface UserOption { id: string; firstName: string; lastName: string; role: string; email: string; }
interface CurrentUser { id: string; role: string; }

type ProjectForm = {
  name: string; description: string;
  status: ProjectData['status'];
  startDate: string; endDate: string;
  memberIds: string[];
};

// ── Static config ─────────────────────────────────────────────────────────────

const STATUS_OPTS: { value: ProjectData['status']; label: string }[] = [
  { value: 'planning', label: 'Planning' }, { value: 'active', label: 'Active' },
  { value: 'on_hold',  label: 'On Hold'  }, { value: 'completed', label: 'Completed' },
  { value: 'archived', label: 'Archived' },
];

const healthCfg = {
  on_track: { label: 'On Track', color: 'text-emerald-600', bg: 'bg-emerald-500/10', dot: 'bg-emerald-500' },
  at_risk:  { label: 'At Risk',  color: 'text-amber-600',   bg: 'bg-amber-500/10',   dot: 'bg-amber-500'   },
  delayed:  { label: 'Delayed',  color: 'text-red-600',     bg: 'bg-red-500/10',     dot: 'bg-red-500'     },
};

const statusCfg: Record<ProjectData['status'], { label: string; color: string; bg: string }> = {
  planning:  { label: 'Planning',  color: 'text-blue-600',          bg: 'bg-blue-500/10'    },
  active:    { label: 'Active',    color: 'text-emerald-600',       bg: 'bg-emerald-500/10' },
  on_hold:   { label: 'On Hold',   color: 'text-amber-600',         bg: 'bg-amber-500/10'   },
  completed: { label: 'Completed', color: 'text-muted-foreground',  bg: 'bg-muted'          },
  archived:  { label: 'Archived',  color: 'text-muted-foreground/60', bg: 'bg-muted'        },
};

function emptyForm(): ProjectForm {
  return { name: '', description: '', status: 'planning', startDate: '', endDate: '', memberIds: [] };
}

function fmtDate(iso: string | null) {
  if (!iso) return '—';
  return new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

function initials(first: string, last: string) {
  return `${first[0] ?? ''}${last[0] ?? ''}`.toUpperCase();
}

const AVATAR_COLORS = ['#6366f1','#10b981','#f59e0b','#3b82f6','#8b5cf6','#ef4444','#06b6d4','#ec4899'];
const avatarColor = (userId: string) => AVATAR_COLORS[userId.charCodeAt(userId.length - 1) % AVATAR_COLORS.length];

// ── Member picker inside the form dialog ──────────────────────────────────────

function MemberPicker({
  selected, all, onChange,
}: {
  selected: string[];
  all: UserOption[];
  onChange: (ids: string[]) => void;
}) {
  const [query, setQuery] = useState('');

  const available = all.filter(u =>
    !selected.includes(u.id) &&
    `${u.firstName} ${u.lastName} ${u.email}`.toLowerCase().includes(query.toLowerCase())
  );

  const selectedUsers = all.filter(u => selected.includes(u.id));

  const add    = (id: string) => onChange([...selected, id]);
  const remove = (id: string) => onChange(selected.filter(x => x !== id));

  return (
    <div className="space-y-3">
      {/* Selected members */}
      {selectedUsers.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {selectedUsers.map(u => (
            <div key={u.id} title={u.email}
              className="flex items-center gap-1.5 pl-1.5 pr-1 py-1 rounded-xl border border-border bg-muted/40 text-xs">
              <div className="w-5 h-5 rounded-full flex items-center justify-center text-[9px] font-bold text-white flex-shrink-0"
                style={{ background: avatarColor(u.id) }}>
                {initials(u.firstName, u.lastName)}
              </div>
              <div className="min-w-0">
                <span className="font-medium">{u.firstName} {u.lastName}</span>
                <span className="text-muted-foreground capitalize text-[10px] ml-1">({u.role})</span>
                <div className="text-muted-foreground/60 text-[10px] leading-tight truncate max-w-28">{u.email}</div>
              </div>
              <button type="button" onClick={() => remove(u.id)}
                className="ml-0.5 text-muted-foreground hover:text-red-500 transition-colors flex-shrink-0">
                <X className="w-3 h-3" />
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Search + add */}
      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground" />
        <input
          value={query}
          onChange={e => setQuery(e.target.value)}
          placeholder="Search people to add…"
          className="w-full pl-8 pr-3 py-2 text-sm border border-border rounded-xl bg-background focus:outline-none focus:ring-2 focus:ring-primary/25"
        />
      </div>

      {query && (
        <div className="rounded-xl border border-border overflow-hidden max-h-40 overflow-y-auto">
          {available.length === 0 ? (
            <div className="px-3 py-2.5 text-sm text-muted-foreground">No matches</div>
          ) : available.map(u => (
            <button key={u.id} type="button" onClick={() => { add(u.id); setQuery(''); }}
              className="w-full flex items-center gap-2.5 px-3 py-2.5 text-sm text-left hover:bg-muted transition-colors">
              <div className="w-7 h-7 rounded-full flex items-center justify-center text-[10px] font-bold text-white flex-shrink-0"
                style={{ background: avatarColor(u.id) }}>
                {initials(u.firstName, u.lastName)}
              </div>
              <div className="flex-1 min-w-0">
                <div className="font-medium text-sm truncate">{u.firstName} {u.lastName}
                  <span className="ml-1.5 text-xs text-muted-foreground font-normal capitalize">({u.role})</span>
                </div>
                <div className="text-xs text-muted-foreground truncate">{u.email}</div>
              </div>
              <UserPlus className="w-3.5 h-3.5 text-muted-foreground flex-shrink-0" />
            </button>
          ))}
        </div>
      )}

      {selected.length === 0 && !query && (
        <p className="text-xs text-muted-foreground/60">No members added yet. Search above to add people.</p>
      )}
    </div>
  );
}

// ── Project form dialog ───────────────────────────────────────────────────────

function ProjectFormDialog({
  initial, title, submitLabel, allUsers, onClose, onSaved,
}: {
  initial: ProjectForm; title: string; submitLabel: string;
  allUsers: UserOption[];
  onClose: () => void;
  onSaved: (form: ProjectForm) => Promise<void>;
}) {
  const [form, setForm]     = useState<ProjectForm>(initial);
  const [saving, setSaving] = useState(false);
  const [error, setError]   = useState('');
  const nameRef = useRef<HTMLInputElement>(null);

  useEffect(() => { nameRef.current?.focus(); }, []);
  const f = (p: Partial<ProjectForm>) => setForm(prev => ({ ...prev, ...p }));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) { setError('Project name is required.'); return; }
    setSaving(true); setError('');
    try { await onSaved(form); }
    catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Something went wrong.');
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/55">
      <div className="bg-card border border-border rounded-2xl w-full max-w-lg shadow-2xl max-h-[90vh] overflow-y-auto">
        <div className="sticky top-0 bg-card flex items-center justify-between px-6 py-4 border-b border-border z-10">
          <h2 className="font-semibold">{title}</h2>
          <button onClick={onClose} className="text-muted-foreground hover:text-foreground transition-colors">
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={submit} className="px-6 py-5 space-y-5">
          {error && (
            <div className="text-sm text-destructive bg-destructive/8 border border-destructive/20 rounded-xl px-3 py-2">
              {error}
            </div>
          )}

          {/* Name */}
          <div className="space-y-1.5">
            <label className="text-sm font-medium">Project Name <span className="text-destructive">*</span></label>
            <input ref={nameRef} value={form.name} onChange={e => f({ name: e.target.value })}
              placeholder="e.g. Mobile App v2.0"
              className="w-full px-3 py-2.5 rounded-xl border border-border bg-background text-sm focus:outline-none focus:ring-2 focus:ring-primary/25" />
          </div>

          {/* Description */}
          <div className="space-y-1.5">
            <label className="text-sm font-medium">Description</label>
            <textarea value={form.description} onChange={e => f({ description: e.target.value })}
              placeholder="What is this project about? (optional)"
              rows={2}
              className="w-full px-3 py-2.5 rounded-xl border border-border bg-background text-sm resize-none focus:outline-none focus:ring-2 focus:ring-primary/25" />
          </div>

          {/* Status */}
          <div className="space-y-1.5">
            <label className="text-sm font-medium">Status</label>
            <AppSelect value={form.status} onChange={v => f({ status: v as ProjectForm['status'] })} options={STATUS_OPTS} />
          </div>

          {/* Dates */}
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="text-sm font-medium">Start Date</label>
              <input type="date" value={form.startDate} onChange={e => f({ startDate: e.target.value })}
                className="w-full px-3 py-2.5 rounded-xl border border-border bg-background text-sm focus:outline-none focus:ring-2 focus:ring-primary/25" />
            </div>
            <div className="space-y-1.5">
              <label className="text-sm font-medium">End Date</label>
              <input type="date" value={form.endDate} onChange={e => f({ endDate: e.target.value })}
                min={form.startDate || undefined}
                className="w-full px-3 py-2.5 rounded-xl border border-border bg-background text-sm focus:outline-none focus:ring-2 focus:ring-primary/25" />
            </div>
          </div>

          {/* Members */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label className="text-sm font-medium">Team Members</label>
              <span className="text-xs text-muted-foreground">{form.memberIds.length} selected</span>
            </div>
            <MemberPicker
              selected={form.memberIds}
              all={allUsers}
              onChange={ids => f({ memberIds: ids })}
            />
          </div>

          <div className="flex gap-3 pt-1">
            <Button type="button" variant="outline" className="flex-1" onClick={onClose}>Cancel</Button>
            <Button type="submit" disabled={saving} className="flex-1 text-white"
              style={{ background: 'linear-gradient(135deg,#6366f1,#7c3aed)' }}>
              {saving ? <><Loader2 className="w-3.5 h-3.5 mr-1.5 animate-spin" />Saving…</> : submitLabel}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}

// ── Project card ──────────────────────────────────────────────────────────────

function ProjectCard({
  project, canManage, onEdit, onDelete,
}: {
  project: ProjectData; canManage: boolean;
  onEdit: (p: ProjectData) => void; onDelete: (p: ProjectData) => void;
}) {
  const hc = healthCfg[project.health];
  const sc = statusCfg[project.status];
  const progress  = project.tasksTotal > 0 ? Math.round((project.tasksCompleted / project.tasksTotal) * 100) : 0;
  const weeksLeft = project.endDate
    ? Math.max(0, Math.ceil((new Date(project.endDate).getTime() - Date.now()) / (7 * 86400000))) : null;
  const progressColor = project.health === 'delayed' ? '#ef4444' : project.health === 'at_risk' ? '#f59e0b' : '#6366f1';

  return (
    <div className={cn(
      'bg-card border rounded-2xl p-5 flex flex-col gap-4 transition-all hover:shadow-md',
      project.health === 'at_risk' ? 'border-amber-500/30 hover:border-amber-500/50' :
      project.health === 'delayed' ? 'border-red-500/30   hover:border-red-500/50'   :
                                     'border-border        hover:border-indigo-500/30',
    )}>
      {/* Header */}
      <div className="flex items-start justify-between gap-2">
        <div className="flex-1 min-w-0">
          <h3 className="font-semibold text-sm leading-snug mb-1 truncate">{project.name}</h3>
          {project.description && (
            <p className="text-xs text-muted-foreground line-clamp-2 leading-relaxed">{project.description}</p>
          )}
        </div>
        <div className="flex flex-col items-end gap-1 flex-shrink-0">
          <Badge className={cn('text-[10px] border-0 capitalize', sc.bg, sc.color)}>{sc.label}</Badge>
          <div className={cn('flex items-center gap-1 text-[10px] font-medium', hc.color)}>
            <span className={cn('w-1.5 h-1.5 rounded-full flex-shrink-0', hc.dot)} />
            {hc.label}
          </div>
        </div>
      </div>

      {/* Progress */}
      <div>
        <div className="flex justify-between text-xs mb-1.5">
          <span className="text-muted-foreground">{project.tasksCompleted} / {project.tasksTotal} tasks</span>
          <span className="font-medium">{progress}%</span>
        </div>
        <div className="h-1.5 rounded-full bg-muted overflow-hidden">
          <div className="h-full rounded-full transition-all"
            style={{ width: `${progress}%`, background: progressColor }} />
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-3 gap-2 text-center">
        <div className="rounded-xl bg-muted/40 py-2">
          <div className="text-xs font-semibold">{project.teamSize}</div>
          <div className="text-[10px] text-muted-foreground mt-0.5">Members</div>
        </div>
        <div className="rounded-xl bg-muted/40 py-2">
          <div className="text-xs font-semibold text-indigo-500">{project.inProgress}</div>
          <div className="text-[10px] text-muted-foreground mt-0.5">Active</div>
        </div>
        <div className="rounded-xl bg-muted/40 py-2">
          <div className={cn('text-xs font-semibold',
            weeksLeft === null ? 'text-muted-foreground' :
            weeksLeft === 0   ? 'text-red-500' :
            weeksLeft <= 2    ? 'text-amber-500' : 'text-foreground')}>
            {weeksLeft === null ? '—' : weeksLeft === 0 ? 'Due!' : `${weeksLeft}w`}
          </div>
          <div className="text-[10px] text-muted-foreground mt-0.5">Left</div>
        </div>
      </div>

      {/* Member avatars */}
      {project.members.length > 0 && (
        <div className="flex items-center gap-2">
          <div className="flex -space-x-2">
            {project.members.slice(0, 5).map(m => (
              <div key={m.userId} title={`${m.firstName} ${m.lastName}`}
                className="w-7 h-7 rounded-full border-2 border-card flex items-center justify-center text-[10px] font-bold text-white flex-shrink-0"
                style={{ background: avatarColor(m.userId) }}>
                {initials(m.firstName, m.lastName)}
              </div>
            ))}
            {project.members.length > 5 && (
              <div className="w-7 h-7 rounded-full border-2 border-card bg-muted flex items-center justify-center text-[9px] font-semibold text-muted-foreground">
                +{project.members.length - 5}
              </div>
            )}
          </div>
          <span className="text-[11px] text-muted-foreground">
            {project.members.slice(0, 2).map(m => m.firstName).join(', ')}
            {project.members.length > 2 ? ` +${project.members.length - 2}` : ''}
          </span>
        </div>
      )}

      {/* Dates */}
      <div className="flex items-center gap-2 text-[11px] text-muted-foreground -mt-1">
        <Calendar className="w-3 h-3 flex-shrink-0" />
        <span>{fmtDate(project.startDate)} – {fmtDate(project.endDate)}</span>
        <span className="ml-auto truncate text-[10px]">
          {project.owner.firstName} {project.owner.lastName}
        </span>
      </div>

      {/* Actions */}
      <div className="flex items-center gap-2 pt-1 border-t border-border/50">
        <button
          onClick={() => window.location.href = '/tasks'}
          className="flex-1 flex items-center justify-center gap-1.5 h-8 rounded-xl border border-border text-xs font-medium text-muted-foreground hover:text-foreground hover:border-indigo-500/40 hover:bg-indigo-500/5 transition-all">
          <ExternalLink className="w-3 h-3" /> View Tasks
        </button>
        {canManage && (
          <>
            <button onClick={() => onEdit(project)}
              className="flex items-center justify-center w-8 h-8 rounded-xl border border-border text-muted-foreground hover:text-indigo-500 hover:border-indigo-500/40 hover:bg-indigo-500/5 transition-all"
              title="Edit project">
              <Pencil className="w-3.5 h-3.5" />
            </button>
            <button onClick={() => onDelete(project)}
              className="flex items-center justify-center w-8 h-8 rounded-xl border border-border text-muted-foreground hover:text-red-500 hover:border-red-500/30 hover:bg-red-500/5 transition-all"
              title="Delete project">
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </>
        )}
      </div>
    </div>
  );
}

// ── Page ──────────────────────────────────────────────────────────────────────

type FilterTab = 'all' | 'active' | 'planning' | 'at_risk' | 'completed';
const FILTER_TABS: { id: FilterTab; label: string }[] = [
  { id: 'all', label: 'All' }, { id: 'active', label: 'Active' },
  { id: 'planning', label: 'Planning' }, { id: 'at_risk', label: 'At Risk' },
  { id: 'completed', label: 'Completed' },
];

export default function ProjectsPage() {
  const [projects,     setProjects]     = useState<ProjectData[]>([]);
  const [allUsers,     setAllUsers]     = useState<UserOption[]>([]);
  const [loading,      setLoading]      = useState(true);
  const [user,         setUser]         = useState<CurrentUser | null>(null);
  const [search,       setSearch]       = useState('');
  const [filterTab,    setFilterTab]    = useState<FilterTab>('all');
  const [showCreate,   setShowCreate]   = useState(false);
  const [editTarget,   setEditTarget]   = useState<ProjectData | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ProjectData | null>(null);
  const [deleting,     setDeleting]     = useState(false);

  const fetchProjects = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/projects');
      if (res.ok) setProjects(await res.json());
    } finally { setLoading(false); }
  };

  useEffect(() => {
    fetchProjects();
    fetch('/api/auth/me').then(r => r.ok ? r.json() : null).then(d => {
      if (d) setUser({ id: d.id, role: d.role });
    });
    fetch('/api/users').then(r => r.ok ? r.json() : []).then(u => {
      setAllUsers(Array.isArray(u) ? u : []);
    });
  }, []);

  const canManage = !!user && ['manager', 'admin', 'executive'].includes(user.role);

  const visible = projects.filter(p => {
    const matchSearch = p.name.toLowerCase().includes(search.toLowerCase()) ||
      (p.description ?? '').toLowerCase().includes(search.toLowerCase());
    const matchTab =
      filterTab === 'all'       ? true :
      filterTab === 'at_risk'   ? p.health !== 'on_track' :
      filterTab === 'completed' ? p.status === 'completed' :
                                  p.status === filterTab;
    return matchSearch && matchTab;
  });

  const stats = [
    { label: 'Total',     value: projects.length,                                    color: 'text-indigo-500', icon: FolderKanban },
    { label: 'Active',    value: projects.filter(p => p.status === 'active').length, color: 'text-emerald-500', icon: TrendingUp   },
    { label: 'Tasks Done',value: projects.reduce((s,p) => s + p.tasksCompleted, 0),  color: 'text-blue-500',    icon: CheckCircle2 },
    { label: 'At Risk',   value: projects.filter(p => p.health !== 'on_track').length,color:'text-amber-500',  icon: AlertCircle  },
  ];

  const handleCreate = async (form: ProjectForm) => {
    const res = await fetch('/api/projects', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: form.name.trim(), description: form.description.trim() || undefined,
        status: form.status,
        startDate: form.startDate || undefined, endDate: form.endDate || undefined,
        memberIds: form.memberIds,
      }),
    });
    if (!res.ok) { const d = await res.json(); throw new Error(d.error); }
    setShowCreate(false); fetchProjects();
  };

  const handleEdit = async (form: ProjectForm) => {
    if (!editTarget) return;
    const res = await fetch(`/api/projects/${editTarget.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: form.name.trim(), description: form.description.trim() || null,
        status: form.status,
        startDate: form.startDate || null, endDate: form.endDate || null,
        memberIds: form.memberIds,
      }),
    });
    if (!res.ok) { const d = await res.json(); throw new Error(d.error); }
    setEditTarget(null); fetchProjects();
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await fetch(`/api/projects/${deleteTarget.id}`, { method: 'DELETE' });
      setDeleteTarget(null); fetchProjects();
    } finally { setDeleting(false); }
  };

  const openEdit = (p: ProjectData) => {
    setEditTarget(p);
  };

  return (
    <div>
      <Topbar title="Projects" />
      <div className="p-6 space-y-6">

        {/* Stats */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {stats.map(s => (
            <div key={s.label} className="bg-card border border-border rounded-2xl p-5">
              <div className="flex items-center justify-between mb-2">
                <span className="text-muted-foreground text-sm">{s.label}</span>
                <s.icon className={cn('w-4 h-4', s.color)} />
              </div>
              <div className={cn('text-2xl font-bold', s.color)}>{s.value}</div>
            </div>
          ))}
        </div>

        {/* Toolbar */}
        <div className="flex items-center gap-3 flex-wrap">
          <div className="flex items-center gap-1 p-1 rounded-xl bg-muted">
            {FILTER_TABS.map(tab => (
              <button key={tab.id} onClick={() => setFilterTab(tab.id)}
                className={cn(
                  'px-3 py-1.5 rounded-lg text-xs font-medium transition-all',
                  filterTab === tab.id ? 'bg-card text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground',
                )}>
                {tab.label}
                {tab.id !== 'all' && (
                  <span className={cn('ml-1.5 tabular-nums', filterTab === tab.id ? 'text-muted-foreground' : 'text-muted-foreground/50')}>
                    {tab.id === 'at_risk'   ? projects.filter(p => p.health !== 'on_track').length :
                     tab.id === 'completed' ? projects.filter(p => p.status === 'completed').length :
                                              projects.filter(p => p.status === tab.id).length}
                  </span>
                )}
              </button>
            ))}
          </div>

          <div className="relative flex-1 min-w-48 max-w-xs">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground" />
            <input value={search} onChange={e => setSearch(e.target.value)}
              placeholder="Search projects…"
              className="w-full pl-8 pr-3 py-2 text-sm bg-background border border-border rounded-xl focus:outline-none focus:ring-2 focus:ring-primary/25" />
          </div>

          {canManage && (
            <Button size="sm" onClick={() => setShowCreate(true)}
              className="ml-auto text-white gap-1.5"
              style={{ background: 'linear-gradient(135deg,#6366f1,#7c3aed)' }}>
              <Plus className="w-4 h-4" /> New Project
            </Button>
          )}
        </div>

        {/* Grid */}
        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {[1,2,3].map(i => (
              <div key={i} className="bg-card border border-border rounded-2xl p-5 animate-pulse space-y-3">
                <div className="h-4 bg-muted rounded w-3/4" />
                <div className="h-3 bg-muted rounded w-full" />
                <div className="h-2 bg-muted rounded" />
              </div>
            ))}
          </div>
        ) : visible.length === 0 ? (
          <div className="text-center py-20">
            <FolderKanban className="w-10 h-10 mx-auto mb-3 text-muted-foreground/30" />
            <p className="text-sm text-muted-foreground">
              {search || filterTab !== 'all' ? 'No projects match your filter.' : 'No projects yet.'}
            </p>
            {canManage && !search && filterTab === 'all' && (
              <Button size="sm" onClick={() => setShowCreate(true)} className="mt-3 text-white text-xs"
                style={{ background: 'linear-gradient(135deg,#6366f1,#7c3aed)' }}>
                <Plus className="w-3.5 h-3.5 mr-1" /> Create First Project
              </Button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {visible.map(p => (
              <ProjectCard key={p.id} project={p} canManage={canManage}
                onEdit={openEdit} onDelete={setDeleteTarget} />
            ))}
          </div>
        )}
      </div>

      {/* Create */}
      {showCreate && (
        <ProjectFormDialog
          initial={emptyForm()} title="New Project" submitLabel="Create Project"
          allUsers={allUsers}
          onClose={() => setShowCreate(false)} onSaved={handleCreate}
        />
      )}

      {/* Edit */}
      {editTarget && (
        <ProjectFormDialog
          initial={{
            name:        editTarget.name,
            description: editTarget.description ?? '',
            status:      editTarget.status,
            startDate:   editTarget.startDate ? editTarget.startDate.split('T')[0] : '',
            endDate:     editTarget.endDate   ? editTarget.endDate.split('T')[0]   : '',
            memberIds:   editTarget.members.map(m => m.userId),
          }}
          title="Edit Project" submitLabel="Save Changes"
          allUsers={allUsers}
          onClose={() => setEditTarget(null)} onSaved={handleEdit}
        />
      )}

      {/* Delete confirm */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/55">
          <div className="bg-card border border-border rounded-2xl w-full max-w-sm shadow-2xl p-6">
            <div className="flex items-center gap-3 mb-4">
              <div className="w-10 h-10 rounded-full bg-red-500/10 flex items-center justify-center flex-shrink-0">
                <Trash2 className="w-5 h-5 text-red-500" />
              </div>
              <div>
                <h2 className="font-semibold">Delete Project</h2>
                <p className="text-xs text-muted-foreground mt-0.5 line-clamp-1">"{deleteTarget.name}"</p>
              </div>
            </div>
            <p className="text-sm text-muted-foreground mb-5">
              This permanently deletes the project and all its tasks. Cannot be undone.
            </p>
            <div className="flex gap-3">
              <Button variant="outline" className="flex-1" onClick={() => setDeleteTarget(null)}>Cancel</Button>
              <Button disabled={deleting} onClick={handleDelete}
                className="flex-1 bg-red-500 hover:bg-red-600 text-white">
                {deleting ? <><Loader2 className="w-4 h-4 mr-1.5 animate-spin" />Deleting…</> : 'Delete'}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
