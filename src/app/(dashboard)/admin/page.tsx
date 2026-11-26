'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import { useSimRefresh } from '@/hooks/useSimRefresh';
import {
  Shield, Users, Settings, Zap, Search, Edit2,
  CheckCircle, XCircle, Clock, Download, UserCheck, AlertCircle,
  Plus, X, Loader2, ToggleLeft, ToggleRight, Pencil, Trash2,
} from 'lucide-react';
import { Topbar } from '@/components/layout/Topbar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { AppSelect } from '@/components/ui/app-select';
import { cn } from '@/lib/utils';

// ── Types ─────────────────────────────────────────────────────────────────────

type AdminTab = 'users' | 'pending' | 'skills' | 'audit' | 'settings';

interface UserRow {
  id: string; firstName: string; lastName: string; email: string;
  role: string; isActive: boolean;
  department?: { name: string } | null;
  manager?: { firstName: string; lastName: string } | null;
  createdAt?: string;
  tasksAssigned?: { id: string }[];
}

interface SkillRow {
  id: string; name: string; category: string; isActive: boolean; slug: string;
}

interface AuditRow {
  id: string; action: string; entityType: string; entityId: string;
  newValues: unknown; createdAt: string;
  actor: { id: string; firstName: string; lastName: string; role: string } | null;
}

interface Manager { id: string; firstName: string; lastName: string; role: string; }
interface Dept    { id: string; name: string; }

// ── Static config ─────────────────────────────────────────────────────────────

const ROLE_COLORS: Record<string, string> = {
  employee:  'bg-blue-500/10 text-blue-600',
  manager:   'bg-indigo-500/10 text-indigo-600',
  admin:     'bg-red-500/10 text-red-600',
  executive: 'bg-amber-500/10 text-amber-600',
};

const CATEGORY_COLORS: Record<string, string> = {
  technical:    'bg-blue-500/10 text-blue-600',
  soft:         'bg-pink-500/10 text-pink-600',
  domain:       'bg-purple-500/10 text-purple-600',
  certification:'bg-amber-500/10 text-amber-600',
  tool:         'bg-emerald-500/10 text-emerald-600',
};

const SKILL_CATEGORIES = [
  { value: 'technical',    label: 'Technical'     },
  { value: 'soft',         label: 'Soft Skills'   },
  { value: 'domain',       label: 'Domain'        },
  { value: 'certification',label: 'Certification' },
  { value: 'tool',         label: 'Tool'          },
];

const ACTION_CHIPS: Record<string, string> = {
  'user.approved':      'bg-emerald-500/10 text-emerald-600',
  'user.edited':        'bg-blue-500/10 text-blue-600',
  'effort.approved':    'bg-indigo-500/10 text-indigo-600',
  'effort.submitted':   'bg-cyan-500/10 text-cyan-600',
  'task.assigned':      'bg-purple-500/10 text-purple-600',
  'task.status_changed':'bg-amber-500/10 text-amber-600',
  'skill.added':        'bg-teal-500/10 text-teal-600',
};

// ── CSV helper ────────────────────────────────────────────────────────────────

function downloadCSV(rows: string[][], filename: string) {
  const csv  = rows.map(r => r.map(c => `"${String(c).replace(/"/g,'""')}"`).join(',')).join('\n');
  const blob = new Blob([csv], { type: 'text/csv' });
  const url  = URL.createObjectURL(blob);
  const a    = document.createElement('a');
  a.href = url; a.download = filename; a.click();
  URL.revokeObjectURL(url);
}

// ── Edit User Modal ───────────────────────────────────────────────────────────

function EditUserModal({
  user, managers, departments,
  onClose, onSaved,
}: {
  user: UserRow;
  managers: Manager[];
  departments: Dept[];
  onClose: () => void;
  onSaved: () => void;
}) {
  const [form, setForm] = useState({
    firstName:    user.firstName,
    lastName:     user.lastName,
    role:         user.role,
    managerId:    user.manager ? managers.find(m => `${m.firstName} ${m.lastName}` === `${user.manager!.firstName} ${user.manager!.lastName}`)?.id ?? '' : '',
    departmentId: user.department ? departments.find(d => d.name === user.department!.name)?.id ?? '' : '',
    isActive:     user.isActive,
  });
  const [saving, setSaving] = useState(false);
  const [error,  setError]  = useState('');

  const save = async () => {
    setSaving(true); setError('');
    try {
      const res = await fetch(`/api/users/${user.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          firstName:    form.firstName.trim(),
          lastName:     form.lastName.trim(),
          role:         form.role,
          managerId:    form.managerId    || null,
          departmentId: form.departmentId || null,
          isActive:     form.isActive,
        }),
      });
      if (!res.ok) { const d = await res.json(); setError(d.error); setSaving(false); return; }
      onSaved();
    } catch { setError('Network error'); setSaving(false); }
  };

  const f = (p: Partial<typeof form>) => setForm(prev => ({ ...prev, ...p }));

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4">
      <div className="bg-card border border-border rounded-2xl w-full max-w-md shadow-2xl">
        <div className="flex items-center justify-between px-6 py-4 border-b border-border">
          <h2 className="font-semibold">Edit User</h2>
          <button onClick={onClose} className="text-muted-foreground hover:text-foreground">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="px-6 py-5 space-y-4">
          {error && (
            <div className="text-sm text-destructive bg-destructive/8 border border-destructive/20 rounded-xl px-3 py-2">{error}</div>
          )}

          {/* Email (read-only) */}
          <div className="space-y-1.5">
            <label className="text-sm font-medium text-muted-foreground">Email (read-only)</label>
            <div className="px-3 py-2.5 rounded-xl border border-border bg-muted/40 text-sm text-muted-foreground">{user.email}</div>
          </div>

          {/* Name */}
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="text-sm font-medium">First Name</label>
              <input value={form.firstName} onChange={e => f({ firstName: e.target.value })}
                className="w-full px-3 py-2.5 rounded-xl border border-border bg-background text-sm focus:outline-none focus:ring-2 focus:ring-primary/25" />
            </div>
            <div className="space-y-1.5">
              <label className="text-sm font-medium">Last Name</label>
              <input value={form.lastName} onChange={e => f({ lastName: e.target.value })}
                className="w-full px-3 py-2.5 rounded-xl border border-border bg-background text-sm focus:outline-none focus:ring-2 focus:ring-primary/25" />
            </div>
          </div>

          {/* Role */}
          <div className="space-y-1.5">
            <label className="text-sm font-medium">Role</label>
            <AppSelect value={form.role} onChange={v => f({ role: v })}
              options={[
                { value: 'employee',  label: 'Employee'  },
                { value: 'manager',   label: 'Manager'   },
                { value: 'admin',     label: 'Admin'     },
                { value: 'executive', label: 'Executive' },
              ]} />
          </div>

          {/* Manager */}
          <div className="space-y-1.5">
            <label className="text-sm font-medium">Reports To</label>
            <AppSelect value={form.managerId} onChange={v => f({ managerId: v })}
              emptyLabel="— No manager —"
              options={managers.filter(m => m.id !== user.id).map(m => ({
                value: m.id,
                label: `${m.firstName} ${m.lastName} (${m.role})`,
              }))} />
          </div>

          {/* Department */}
          <div className="space-y-1.5">
            <label className="text-sm font-medium">Department</label>
            <AppSelect value={form.departmentId} onChange={v => f({ departmentId: v })}
              emptyLabel="— No department —"
              options={departments.map(d => ({ value: d.id, label: d.name }))} />
          </div>

          {/* Active toggle */}
          <div className="flex items-center justify-between p-3.5 rounded-xl border border-border">
            <div>
              <div className="text-sm font-medium">Account Status</div>
              <div className="text-xs text-muted-foreground mt-0.5">
                {form.isActive ? 'Active — user can log in' : 'Inactive — user cannot log in'}
              </div>
            </div>
            <button type="button" onClick={() => f({ isActive: !form.isActive })}
              className={cn('transition-colors', form.isActive ? 'text-emerald-500' : 'text-muted-foreground')}>
              {form.isActive ? <ToggleRight className="w-8 h-8" /> : <ToggleLeft className="w-8 h-8" />}
            </button>
          </div>
        </div>

        <div className="px-6 pb-5 flex gap-3">
          <Button variant="outline" className="flex-1" onClick={onClose}>Cancel</Button>
          <Button disabled={saving} onClick={save} className="flex-1 text-white"
            style={{ background: 'linear-gradient(135deg,#6366f1,#7c3aed)' }}>
            {saving ? <><Loader2 className="w-3.5 h-3.5 mr-1.5 animate-spin" />Saving…</> : 'Save Changes'}
          </Button>
        </div>
      </div>
    </div>
  );
}

// ── Settings Tab ─────────────────────────────────────────────────────────────

function SettingsTab() {
  interface PolicyRow { id?: string; key: string; value: string; label: string; updatedAt?: string }
  const [policies, setPolicies] = useState<PolicyRow[]>([])
  const [editing, setEditing]   = useState<string | null>(null)
  const [editVal, setEditVal]   = useState('')
  const [saving,  setSaving]    = useState(false)

  useEffect(() => {
    fetch('/api/org-policies').then(r => r.json()).then(setPolicies).catch(() => {})
  }, [])

  const startEdit = (p: PolicyRow) => { setEditing(p.key); setEditVal(p.value) }
  const cancelEdit = () => { setEditing(null); setEditVal('') }

  const saveEdit = async (key: string) => {
    setSaving(true)
    try {
      const res = await fetch('/api/org-policies', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ key, value: editVal }),
      })
      if (res.ok) {
        setPolicies(prev => prev.map(p => p.key === key ? { ...p, value: editVal } : p))
        setEditing(null)
      }
    } finally {
      setSaving(false)
    }
  }

  const STATIC_SETTINGS = [
    { title: 'Registration Flow',     desc: 'New employees require manager approval',    value: 'Enabled',           icon: '✅' },
    { title: 'Email Notifications',   desc: 'Approval/task/effort events trigger emails', value: 'Console mode (dev)', icon: '📧' },
    { title: 'Session Duration',      desc: 'HMAC-SHA256 signed cookie lifetime',         value: '7 days',            icon: '🔐' },
    { title: 'Burnout Alert Trigger', desc: 'Risk score that triggers manager notification', value: '60 / 100',       icon: '🔥' },
  ]

  return (
    <div className="space-y-6 max-w-2xl">
      {/* Editable org policies */}
      <div>
        <h3 className="text-sm font-semibold mb-3 text-foreground">Workforce Policies</h3>
        <div className="space-y-3">
          {policies.map(p => (
            <div key={p.key} className="flex items-center gap-4 p-4 bg-card border border-border rounded-2xl">
              <span className="text-xl flex-shrink-0">⚙️</span>
              <div className="flex-1">
                <div className="font-medium text-sm">{p.label}</div>
                <div className="text-[11px] text-muted-foreground mt-0.5 font-mono">{p.key}</div>
              </div>
              {editing === p.key ? (
                <div className="flex items-center gap-2">
                  <input
                    type="number" value={editVal} onChange={e => setEditVal(e.target.value)}
                    className="w-20 p-1.5 text-sm border border-border rounded-lg bg-background focus:outline-none focus:ring-2 focus:ring-primary/30"
                  />
                  <Button size="sm" disabled={saving} onClick={() => saveEdit(p.key)}
                    style={{ background: 'linear-gradient(135deg,#6366f1,#8b5cf6)' }} className="text-white text-xs px-2 h-7">
                    {saving ? <Loader2 className="w-3 h-3 animate-spin" /> : 'Save'}
                  </Button>
                  <Button size="sm" variant="ghost" onClick={cancelEdit} className="text-xs px-2 h-7">✕</Button>
                </div>
              ) : (
                <div className="flex items-center gap-2">
                  <span className="text-sm font-semibold text-foreground">{p.value}</span>
                  <button onClick={() => startEdit(p)} className="text-muted-foreground hover:text-indigo-500 transition-colors">
                    <Pencil className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Read-only system settings */}
      <div>
        <h3 className="text-sm font-semibold mb-3 text-foreground">System Settings</h3>
        <div className="space-y-3">
          {STATIC_SETTINGS.map(s => (
            <div key={s.title} className="flex items-center gap-4 p-4 bg-card border border-border rounded-2xl">
              <span className="text-xl flex-shrink-0">{s.icon}</span>
              <div className="flex-1">
                <div className="font-medium text-sm">{s.title}</div>
                <div className="text-xs text-muted-foreground mt-0.5">{s.desc}</div>
              </div>
              <div className="text-sm font-medium text-foreground">{s.value}</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

// ── Page ──────────────────────────────────────────────────────────────────────

export default function AdminPage() {
  const [tab,          setTab]          = useState<AdminTab>('users');

  // Users
  const [search,       setSearch]       = useState('');
  const [users,        setUsers]        = useState<UserRow[]>([]);
  const [loadingUsers, setLoadingUsers] = useState(true);
  const [editUser,     setEditUser]     = useState<UserRow | null>(null);
  const [managers,     setManagers]     = useState<Manager[]>([]);
  const [departments,  setDepartments]  = useState<Dept[]>([]);
  const [actionLoading,setActionLoading]= useState<string | null>(null);
  const [confirmApproveUser, setConfirmApproveUser] = useState<UserRow | null>(null);
  const [confirmRejectUser,  setConfirmRejectUser]  = useState<UserRow | null>(null);

  // Pending
  const [pendingUsers, setPendingUsers] = useState<UserRow[]>([]);

  // Skills
  const [skills,       setSkills]       = useState<SkillRow[]>([]);
  const [skillLoading, setSkillLoading] = useState(false);
  const [skillSearch,  setSkillSearch]  = useState('');
  const [showAddSkill, setShowAddSkill] = useState(false);
  const [newSkill,     setNewSkill]     = useState({ name: '', category: 'technical' });
  const [addingSkill,  setAddingSkill]  = useState(false);
  const [editSkill,    setEditSkill]    = useState<SkillRow | null>(null);
  const [savingSkill,  setSavingSkill]  = useState(false);
  const [skillCatFilter,setSkillCatFilter]=useState('');

  // Audit
  const [auditLogs,    setAuditLogs]    = useState<AuditRow[]>([]);
  const [auditLoading, setAuditLoading] = useState(false);
  const [auditEntity,  setAuditEntity]  = useState('');
  const [auditAction,  setAuditAction]  = useState('');
  const [auditDateFrom,setAuditDateFrom]= useState('');
  const [auditDateTo,  setAuditDateTo]  = useState('');

  // ── Fetchers ───────────────────────────────────────────────────────────────

  const fetchUsers = useCallback(async () => {
    setLoadingUsers(true);
    try {
      const res = await fetch(`/api/users?search=${encodeURIComponent(search)}&all=true`);
      setUsers(Array.isArray(await res.json()) ? await fetch(`/api/users?search=${encodeURIComponent(search)}&all=true`).then(r=>r.json()) : []);
    } finally { setLoadingUsers(false); }
  }, [search]);

  const fetchPending = useCallback(async () => {
    const res = await fetch('/api/users/pending');
    if (res.ok) setPendingUsers(await res.json());
  }, []);

  const fetchManagers = useCallback(async () => {
    const res = await fetch('/api/users/managers');
    if (res.ok) setManagers(await res.json());
  }, []);

  const fetchDepts = useCallback(async () => {
    const res = await fetch('/api/departments').catch(() => null);
    if (res?.ok) setDepartments(await res.json());
  }, []);

  const fetchSkills = useCallback(async () => {
    setSkillLoading(true);
    try {
      const res = await fetch('/api/skills?all=true');
      if (res.ok) setSkills(await res.json());
    } finally { setSkillLoading(false); }
  }, []);

  const fetchAudit = useCallback(async () => {
    setAuditLoading(true);
    try {
      const p = new URLSearchParams();
      if (auditEntity)   p.set('entityType', auditEntity);
      if (auditAction)   p.set('action',     auditAction);
      if (auditDateFrom) p.set('dateFrom',   auditDateFrom);
      if (auditDateTo)   p.set('dateTo',     auditDateTo);
      p.set('limit', '200');
      const res = await fetch(`/api/audit?${p}`);
      if (res.ok) setAuditLogs(await res.json());
    } finally { setAuditLoading(false); }
  }, [auditEntity, auditAction, auditDateFrom, auditDateTo]);

  useEffect(() => { fetchUsers(); fetchPending(); fetchManagers(); fetchDepts(); }, []);
  useEffect(() => { if (tab === 'skills') fetchSkills(); }, [tab]);
  useEffect(() => { if (tab === 'audit')  fetchAudit();  }, [tab, auditEntity, auditAction, auditDateFrom, auditDateTo]);
  useSimRefresh(fetchUsers);
  useSimRefresh(fetchPending);

  // ── Fix double-fetch in fetchUsers ────────────────────────────────────────

  const realFetchUsers = useCallback(async () => {
    setLoadingUsers(true);
    try {
      const res  = await fetch(`/api/users?search=${encodeURIComponent(search)}&all=true`);
      const data = await res.json();
      setUsers(Array.isArray(data) ? data : []);
    } finally { setLoadingUsers(false); }
  }, [search]);

  useEffect(() => { realFetchUsers(); }, [realFetchUsers]);

  // ── Actions ───────────────────────────────────────────────────────────────

  const doApproveUser = async (id: string) => {
    setConfirmApproveUser(null);
    setActionLoading(id + '_approve');
    try { await fetch(`/api/users/${id}/approve`, { method: 'POST' }); await Promise.all([fetchPending(), realFetchUsers()]); }
    finally { setActionLoading(null); }
  };

  const doRejectUser = async (id: string) => {
    setConfirmRejectUser(null);
    setActionLoading(id + '_reject');
    try { await fetch(`/api/users/${id}/reject`, { method: 'POST' }); await fetchPending(); }
    finally { setActionLoading(null); }
  };

  const toggleSkillActive = async (skill: SkillRow) => {
    await fetch(`/api/skills/${skill.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ isActive: !skill.isActive }),
    });
    fetchSkills();
  };

  const addSkill = async () => {
    if (!newSkill.name.trim()) return;
    setAddingSkill(true);
    try {
      const res = await fetch('/api/skills', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newSkill),
      });
      if (res.ok) { setNewSkill({ name: '', category: 'technical' }); setShowAddSkill(false); fetchSkills(); }
    } finally { setAddingSkill(false); }
  };

  const saveSkillEdit = async () => {
    if (!editSkill) return;
    setSavingSkill(true);
    try {
      await fetch(`/api/skills/${editSkill.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: editSkill.name, category: editSkill.category }),
      });
      setEditSkill(null); fetchSkills();
    } finally { setSavingSkill(false); }
  };

  const exportUsers = () => {
    const rows = [
      ['Name', 'Email', 'Role', 'Department', 'Manager', 'Status', 'Tasks'],
      ...users.map(u => [
        `${u.firstName} ${u.lastName}`, u.email, u.role,
        u.department?.name ?? '', u.manager ? `${u.manager.firstName} ${u.manager.lastName}` : '',
        u.isActive ? 'Active' : 'Inactive', String(u.tasksAssigned?.length ?? 0),
      ]),
    ];
    downloadCSV(rows, 'skillforge-users.csv');
  };

  const exportAudit = () => {
    const rows = [
      ['Time', 'Actor', 'Action', 'Entity Type', 'Entity ID', 'Details'],
      ...auditLogs.map(l => [
        new Date(l.createdAt).toISOString(),
        l.actor ? `${l.actor.firstName} ${l.actor.lastName}` : 'System',
        l.action, l.entityType, l.entityId,
        JSON.stringify(l.newValues ?? {}),
      ]),
    ];
    downloadCSV(rows, 'skillforge-audit.csv');
  };

  // ── Tab config ────────────────────────────────────────────────────────────

  const tabs: { id: AdminTab; label: string; icon: React.ComponentType<{ className?: string }>; badge?: number }[] = [
    { id: 'users',   label: 'Users',    icon: Users    },
    { id: 'pending', label: 'Approvals',icon: UserCheck, badge: pendingUsers.length },
    { id: 'skills',  label: 'Skills',   icon: Zap      },
    { id: 'audit',   label: 'Audit',    icon: Shield   },
    { id: 'settings',label: 'Settings', icon: Settings },
  ];  const visibleSkills = skills.filter(s =>
    s.name.toLowerCase().includes(skillSearch.toLowerCase()) &&
    (!skillCatFilter || s.category === skillCatFilter)
  );

  return (
    <div>
      <Topbar title="Admin Panel" />
      <div className="p-6 space-y-6">

        {/* Tab nav */}
        <div className="flex items-center gap-1 p-1 rounded-2xl bg-muted w-fit flex-wrap">
          {tabs.map(t => (
            <button key={t.id} onClick={() => setTab(t.id)}
              className={cn(
                'flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-medium transition-all',
                tab === t.id ? 'bg-card text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground',
              )}>
              <t.icon className="w-3.5 h-3.5" />
              {t.label}
              {t.badge !== undefined && t.badge > 0 && (
                <span className="bg-red-500 text-white text-[10px] font-bold rounded-full w-4 h-4 flex items-center justify-center">
                  {t.badge}
                </span>
              )}
            </button>
          ))}
        </div>

        {/* ── USERS TAB ─────────────────────────────────────────────────── */}
        {tab === 'users' && (
          <div className="space-y-4">
            <div className="flex items-center gap-3 flex-wrap">
              <div className="relative flex-1 max-w-sm">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                <input value={search} onChange={e => setSearch(e.target.value)}
                  className="w-full pl-9 pr-4 py-2 text-sm border border-border rounded-xl bg-background focus:outline-none focus:ring-2 focus:ring-primary/25"
                  placeholder="Search users by name or email…" />
              </div>
              <div className="text-xs text-muted-foreground ml-auto">{users.length} users</div>
              <Button size="sm" variant="outline" className="gap-1.5" onClick={exportUsers}>
                <Download className="w-3.5 h-3.5" /> Export CSV
              </Button>
            </div>

            <div className="bg-card border border-border rounded-2xl overflow-hidden">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-border bg-muted/30">
                    {['User', 'Role', 'Department', 'Manager', 'Status', 'Tasks', ''].map(h => (
                      <th key={h} className="px-4 py-3 text-left text-xs font-semibold text-muted-foreground">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {loadingUsers ? (
                    <tr><td colSpan={7} className="px-4 py-10 text-center text-muted-foreground text-sm">Loading…</td></tr>
                  ) : users.length === 0 ? (
                    <tr><td colSpan={7} className="px-4 py-10 text-center text-muted-foreground text-sm">No users found</td></tr>
                  ) : users.map(user => (
                    <tr key={user.id} className="border-b border-border/50 hover:bg-muted/20 transition-colors">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 rounded-xl flex items-center justify-center text-xs font-bold text-white flex-shrink-0"
                            style={{ background: 'linear-gradient(135deg,#6366f1,#8b5cf6)' }}>
                            {user.firstName[0]}{user.lastName[0]}
                          </div>
                          <div>
                            <div className="font-medium">{user.firstName} {user.lastName}</div>
                            <div className="text-xs text-muted-foreground">{user.email}</div>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <Badge className={cn('text-xs border-0 capitalize', ROLE_COLORS[user.role] ?? 'bg-muted text-muted-foreground')}>
                          {user.role}
                        </Badge>
                      </td>
                      <td className="px-4 py-3 text-xs text-muted-foreground">{user.department?.name ?? '—'}</td>
                      <td className="px-4 py-3 text-xs text-muted-foreground">
                        {user.manager ? `${user.manager.firstName} ${user.manager.lastName}` : '—'}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-1.5">
                          <div className={cn('w-2 h-2 rounded-full', user.isActive ? 'bg-emerald-500' : 'bg-amber-500')} />
                          <span className={cn('text-xs', user.isActive ? 'text-emerald-600' : 'text-amber-600')}>
                            {user.isActive ? 'Active' : 'Inactive'}
                          </span>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-xs text-muted-foreground">
                        {user.tasksAssigned?.length ?? 0}
                      </td>
                      <td className="px-4 py-3">
                        <button onClick={() => { setEditUser(user); fetchManagers(); fetchDepts(); }}
                          className="p-1.5 rounded-lg text-muted-foreground hover:text-indigo-500 hover:bg-indigo-500/8 transition-colors">
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* ── PENDING APPROVALS TAB ─────────────────────────────────────── */}
        {tab === 'pending' && (
          <div className="space-y-4">
            {pendingUsers.length === 0 ? (
              <div className="bg-card border border-border rounded-2xl p-14 text-center">
                <CheckCircle className="w-10 h-10 text-emerald-500 mx-auto mb-3" />
                <div className="text-sm font-medium mb-1">All caught up!</div>
                <div className="text-xs text-muted-foreground">No pending registrations.</div>
              </div>
            ) : (
              <>
                <div className="flex items-center gap-2 p-3 bg-amber-500/5 border border-amber-500/20 rounded-xl text-sm">
                  <AlertCircle className="w-4 h-4 text-amber-500 flex-shrink-0" />
                  <span className="text-amber-600">{pendingUsers.length} employee{pendingUsers.length !== 1 ? 's' : ''} waiting for approval</span>
                </div>
                <div className="bg-card border border-border rounded-2xl overflow-hidden">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-border bg-muted/30">
                        {['Employee','Role','Department','Manager Requested','Registered','Actions'].map(h => (
                          <th key={h} className="px-4 py-3 text-left text-xs font-semibold text-muted-foreground">{h}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {pendingUsers.map(user => (
                        <tr key={user.id} className="border-b border-border/50 hover:bg-muted/20 transition-colors">
                          <td className="px-4 py-3">
                            <div className="flex items-center gap-3">
                              <div className="w-8 h-8 rounded-xl bg-amber-500/15 flex items-center justify-center text-xs font-bold text-amber-600 flex-shrink-0">
                                {user.firstName[0]}{user.lastName[0]}
                              </div>
                              <div>
                                <div className="font-medium">{user.firstName} {user.lastName}</div>
                                <div className="text-xs text-muted-foreground">{user.email}</div>
                              </div>
                            </div>
                          </td>
                          <td className="px-4 py-3">
                            <Badge className={cn('text-xs border-0 capitalize', ROLE_COLORS[user.role] ?? 'bg-muted')}>{user.role}</Badge>
                          </td>
                          <td className="px-4 py-3 text-xs text-muted-foreground">{user.department?.name ?? '—'}</td>
                          <td className="px-4 py-3 text-xs text-muted-foreground">
                            {user.manager ? `${user.manager.firstName} ${user.manager.lastName}` : '—'}
                          </td>
                          <td className="px-4 py-3 text-xs text-muted-foreground">
                            <div className="flex items-center gap-1">
                              <Clock className="w-3 h-3" />
                              {user.createdAt ? new Date(user.createdAt).toLocaleDateString('en-US', { month:'short', day:'numeric', hour:'2-digit', minute:'2-digit' }) : '—'}
                            </div>
                          </td>
                          <td className="px-4 py-3">
                            <div className="flex gap-2">
                              <Button size="sm" onClick={() => setConfirmApproveUser(user)}
                                disabled={actionLoading === user.id + '_approve'}
                                className="h-7 text-xs bg-emerald-500 hover:bg-emerald-600 text-white gap-1">
                                <CheckCircle className="w-3 h-3" />
                                {actionLoading === user.id + '_approve' ? '…' : 'Approve'}
                              </Button>
                              <Button size="sm" variant="outline" onClick={() => setConfirmRejectUser(user)}
                                disabled={actionLoading === user.id + '_reject'}
                                className="h-7 text-xs text-red-500 border-red-500/30 hover:bg-red-500/10 gap-1">
                                <XCircle className="w-3 h-3" />Reject
                              </Button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </div>
        )}

        {/* ── SKILLS TAXONOMY TAB ───────────────────────────────────────── */}
        {tab === 'skills' && (
          <div className="space-y-4">
            <div className="flex items-center gap-3 flex-wrap">
              <div className="relative flex-1 max-w-xs">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground" />
                <input value={skillSearch} onChange={e => setSkillSearch(e.target.value)}
                  className="w-full pl-8 pr-3 py-2 text-sm border border-border rounded-xl bg-background focus:outline-none focus:ring-2 focus:ring-primary/25"
                  placeholder="Search skills…" />
              </div>
              <AppSelect value={skillCatFilter} onChange={setSkillCatFilter}
                emptyLabel="All Categories"
                options={SKILL_CATEGORIES}
                className="w-44" />
              <div className="text-xs text-muted-foreground">
                {visibleSkills.length} / {skills.length} skills
                ({skills.filter(s => !s.isActive).length} inactive)
              </div>
              <Button size="sm" onClick={() => setShowAddSkill(v => !v)}
                className="ml-auto text-white gap-1.5" style={{ background: 'linear-gradient(135deg,#6366f1,#7c3aed)' }}>
                <Plus className="w-4 h-4" /> Add Skill
              </Button>
            </div>

            {/* Inline add form */}
            {showAddSkill && (
              <div className="flex items-center gap-3 p-4 bg-muted/30 border border-border rounded-2xl">
                <input value={newSkill.name} onChange={e => setNewSkill(p => ({ ...p, name: e.target.value }))}
                  placeholder="Skill name…"
                  className="flex-1 px-3 py-2 text-sm border border-border rounded-xl bg-background focus:outline-none focus:ring-2 focus:ring-primary/25" />
                <AppSelect value={newSkill.category} onChange={v => setNewSkill(p => ({ ...p, category: v }))}
                  options={SKILL_CATEGORIES} className="w-44" />
                <Button size="sm" onClick={addSkill} disabled={addingSkill || !newSkill.name.trim()}
                  className="text-white" style={{ background: '#6366f1' }}>
                  {addingSkill ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : 'Add'}
                </Button>
                <Button size="sm" variant="ghost" onClick={() => setShowAddSkill(false)}>Cancel</Button>
              </div>
            )}

            <div className="bg-card border border-border rounded-2xl overflow-hidden">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-border bg-muted/30">
                    {['Skill Name','Category','Status','Actions'].map(h => (
                      <th key={h} className="px-4 py-3 text-left text-xs font-semibold text-muted-foreground">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {skillLoading ? (
                    <tr><td colSpan={4} className="px-4 py-10 text-center text-muted-foreground text-sm">Loading…</td></tr>
                  ) : visibleSkills.length === 0 ? (
                    <tr><td colSpan={4} className="px-4 py-10 text-center text-muted-foreground text-sm">No skills found</td></tr>
                  ) : visibleSkills.map(skill => (
                    <tr key={skill.id} className={cn('border-b border-border/50 hover:bg-muted/20 transition-colors', !skill.isActive && 'opacity-50')}>
                      <td className="px-4 py-3">
                        {editSkill?.id === skill.id ? (
                          <input value={editSkill.name} onChange={e => setEditSkill(p => p ? { ...p, name: e.target.value } : null)}
                            className="px-2.5 py-1.5 text-sm border border-primary/40 rounded-lg bg-background focus:outline-none focus:ring-2 focus:ring-primary/25 w-48" />
                        ) : (
                          <span className="font-medium">{skill.name}</span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        {editSkill?.id === skill.id ? (
                          <AppSelect value={editSkill.category} onChange={v => setEditSkill(p => p ? { ...p, category: v } : null)}
                            options={SKILL_CATEGORIES} size="sm" className="w-40" />
                        ) : (
                          <span className={cn('text-xs font-medium px-2 py-0.5 rounded-full capitalize', CATEGORY_COLORS[skill.category] ?? 'bg-muted text-muted-foreground')}>
                            {skill.category}
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <button onClick={() => toggleSkillActive(skill)}
                          className={cn('flex items-center gap-1.5 text-xs font-medium transition-colors',
                            skill.isActive ? 'text-emerald-600 hover:text-emerald-700' : 'text-muted-foreground hover:text-foreground')}>
                          {skill.isActive ? <ToggleRight className="w-4 h-4" /> : <ToggleLeft className="w-4 h-4" />}
                          {skill.isActive ? 'Active' : 'Inactive'}
                        </button>
                      </td>
                      <td className="px-4 py-3">
                        {editSkill?.id === skill.id ? (
                          <div className="flex gap-2">
                            <Button size="sm" onClick={saveSkillEdit} disabled={savingSkill}
                              className="h-6 text-[10px] text-white" style={{ background: '#6366f1' }}>
                              {savingSkill ? '…' : 'Save'}
                            </Button>
                            <Button size="sm" variant="ghost" className="h-6 text-[10px]" onClick={() => setEditSkill(null)}>
                              Cancel
                            </Button>
                          </div>
                        ) : (
                          <button onClick={() => setEditSkill(skill)}
                            className="p-1.5 rounded-lg text-muted-foreground hover:text-indigo-500 hover:bg-indigo-500/8 transition-colors">
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* ── AUDIT LOGS TAB ────────────────────────────────────────────── */}
        {tab === 'audit' && (
          <div className="space-y-4">
            {/* Filters */}
            <div className="flex items-center gap-3 flex-wrap">
              <AppSelect value={auditEntity} onChange={setAuditEntity}
                emptyLabel="All Entity Types"
                options={[
                  { value: 'User',      label: 'User'       },
                  { value: 'Task',      label: 'Task'       },
                  { value: 'EffortLog', label: 'Effort Log' },
                  { value: 'UserSkill', label: 'User Skill' },
                ]}
                className="w-44" />
              <AppSelect value={auditAction} onChange={setAuditAction}
                emptyLabel="All Actions"
                options={[
                  { value: 'user.approved',      label: 'User Approved'      },
                  { value: 'user.edited',         label: 'User Edited'        },
                  { value: 'effort.approved',     label: 'Effort Approved'    },
                  { value: 'effort.submitted',    label: 'Effort Submitted'   },
                  { value: 'task.assigned',       label: 'Task Assigned'      },
                  { value: 'task.status_changed', label: 'Task Status'        },
                ]}
                className="w-44" />
              <div className="flex items-center gap-2">
                <input type="date" value={auditDateFrom} onChange={e => setAuditDateFrom(e.target.value)}
                  className="px-3 py-2 text-sm border border-border rounded-xl bg-background focus:outline-none focus:ring-2 focus:ring-primary/25" />
                <span className="text-muted-foreground text-xs">to</span>
                <input type="date" value={auditDateTo} onChange={e => setAuditDateTo(e.target.value)}
                  className="px-3 py-2 text-sm border border-border rounded-xl bg-background focus:outline-none focus:ring-2 focus:ring-primary/25" />
              </div>
              <div className="text-xs text-muted-foreground">{auditLogs.length} entries</div>
              <Button size="sm" variant="outline" className="ml-auto gap-1.5" onClick={exportAudit}>
                <Download className="w-3.5 h-3.5" /> Export CSV
              </Button>
            </div>

            <div className="bg-card border border-border rounded-2xl overflow-hidden">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-border bg-muted/30">
                    {['Time','Actor','Action','Entity','Details'].map(h => (
                      <th key={h} className="px-4 py-3 text-left text-xs font-semibold text-muted-foreground">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {auditLoading ? (
                    <tr><td colSpan={5} className="px-4 py-10 text-center text-muted-foreground text-sm">Loading…</td></tr>
                  ) : auditLogs.length === 0 ? (
                    <tr><td colSpan={5} className="px-4 py-10 text-center text-muted-foreground text-sm">No audit logs match your filters</td></tr>
                  ) : auditLogs.map(log => (
                    <tr key={log.id} className="border-b border-border/50 hover:bg-muted/20 transition-colors">
                      <td className="px-4 py-3 text-xs text-muted-foreground whitespace-nowrap">
                        {new Date(log.createdAt).toLocaleString('en-US', { month:'short', day:'numeric', hour:'2-digit', minute:'2-digit' })}
                      </td>
                      <td className="px-4 py-3 text-sm font-medium">
                        {log.actor ? `${log.actor.firstName} ${log.actor.lastName}` : 'System'}
                      </td>
                      <td className="px-4 py-3">
                        <span className={cn('text-[10px] font-semibold px-2 py-0.5 rounded-full', ACTION_CHIPS[log.action] ?? 'bg-muted text-muted-foreground')}>
                          {log.action}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-xs text-muted-foreground">{log.entityType}</td>
                      <td className="px-4 py-3 text-xs text-muted-foreground font-mono truncate max-w-xs">
                        {log.newValues ? JSON.stringify(log.newValues).slice(0, 70) : '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* ── SETTINGS TAB ─────────────────────────────────────────────── */}
        {tab === 'settings' && <SettingsTab />}
      </div>

      {/* ── Edit User Modal ────────────────────────────────────────────── */}
      {editUser && (
        <EditUserModal
          user={editUser}
          managers={managers}
          departments={departments}
          onClose={() => setEditUser(null)}
          onSaved={() => { setEditUser(null); realFetchUsers(); }}
        />
      )}

      {confirmApproveUser && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4">
          <div className="bg-card border border-border rounded-2xl p-6 w-full max-w-sm shadow-2xl">
            <div className="flex items-center gap-3 mb-4">
              <div className="w-10 h-10 rounded-full bg-emerald-500/10 flex items-center justify-center flex-shrink-0">
                <CheckCircle className="w-5 h-5 text-emerald-500" />
              </div>
              <div>
                <h2 className="font-semibold">Approve Registration</h2>
                <p className="text-xs text-muted-foreground mt-0.5">
                  {confirmApproveUser.firstName} {confirmApproveUser.lastName}
                </p>
              </div>
            </div>
            <p className="text-sm text-muted-foreground mb-5">
              <strong>{confirmApproveUser.firstName}</strong> will be notified by email and can log in immediately.
            </p>
            <div className="flex gap-3">
              <Button variant="outline" className="flex-1" onClick={() => setConfirmApproveUser(null)}>Cancel</Button>
              <Button
                className="flex-1 bg-emerald-500 hover:bg-emerald-600 text-white"
                disabled={actionLoading === confirmApproveUser.id + '_approve'}
                onClick={() => doApproveUser(confirmApproveUser.id)}
              >
                {actionLoading === confirmApproveUser.id + '_approve' ? 'Approving…' : 'Approve'}
              </Button>
            </div>
          </div>
        </div>
      )}

      {confirmRejectUser && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4">
          <div className="bg-card border border-border rounded-2xl p-6 w-full max-w-sm shadow-2xl">
            <div className="flex items-center gap-3 mb-4">
              <div className="w-10 h-10 rounded-full bg-red-500/10 flex items-center justify-center flex-shrink-0">
                <XCircle className="w-5 h-5 text-red-500" />
              </div>
              <div>
                <h2 className="font-semibold">Reject Registration</h2>
                <p className="text-xs text-muted-foreground mt-0.5">
                  {confirmRejectUser.firstName} {confirmRejectUser.lastName}
                </p>
              </div>
            </div>
            <p className="text-sm text-muted-foreground mb-5">
              This will <strong>permanently delete</strong> {confirmRejectUser.firstName}'s account. They must register again. This cannot be undone.
            </p>
            <div className="flex gap-3">
              <Button variant="outline" className="flex-1" onClick={() => setConfirmRejectUser(null)}>Cancel</Button>
              <Button
                className="flex-1 bg-red-500 hover:bg-red-600 text-white"
                disabled={actionLoading === confirmRejectUser.id + '_reject'}
                onClick={() => doRejectUser(confirmRejectUser.id)}
              >
                {actionLoading === confirmRejectUser.id + '_reject' ? 'Rejecting…' : 'Reject'}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
