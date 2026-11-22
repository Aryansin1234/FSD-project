'use client';

import { useState, useEffect, useCallback } from 'react';
import {
  Shield, Users, Settings, Activity, Plus, Search, Edit2, Trash2,
  CheckCircle, XCircle, Clock, Filter, Download, UserCheck, AlertCircle
} from 'lucide-react';
import { Topbar } from '@/components/layout/Topbar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

type AdminTab = 'users' | 'pending' | 'skills' | 'audit' | 'settings';

interface UserRow {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  role: string;
  isActive: boolean;
  department?: { name: string } | null;
  manager?: { firstName: string; lastName: string } | null;
  createdAt?: string;
  tasksAssigned?: { id: string }[];
  skills?: { skill: { name: string } }[];
}

const roleColors: Record<string, string> = {
  employee: 'bg-blue-500/10 text-blue-600',
  manager: 'bg-indigo-500/10 text-indigo-600',
  admin: 'bg-red-500/10 text-red-600',
  executive: 'bg-amber-500/10 text-amber-600',
};

export default function AdminPage() {
  const [tab, setTab] = useState<AdminTab>('users');
  const [search, setSearch] = useState('');
  const [users, setUsers] = useState<UserRow[]>([]);
  const [pendingUsers, setPendingUsers] = useState<UserRow[]>([]);
  const [loadingUsers, setLoadingUsers] = useState(true);
  const [actionLoading, setActionLoading] = useState<string | null>(null);

  const fetchUsers = useCallback(async () => {
    setLoadingUsers(true);
    try {
      const res = await fetch(`/api/users?search=${encodeURIComponent(search)}`);
      const data = await res.json();
      setUsers(Array.isArray(data) ? data : []);
    } finally {
      setLoadingUsers(false);
    }
  }, [search]);

  const fetchPending = useCallback(async () => {
    try {
      const res = await fetch('/api/users/pending');
      const data = await res.json();
      setPendingUsers(Array.isArray(data) ? data : []);
    } catch {}
  }, []);

  useEffect(() => { fetchUsers(); }, [fetchUsers]);
  useEffect(() => { fetchPending(); }, [fetchPending]);

  const approveUser = async (id: string) => {
    setActionLoading(id + '_approve');
    try {
      await fetch(`/api/users/${id}/approve`, { method: 'POST' });
      await fetchPending();
      await fetchUsers();
    } finally {
      setActionLoading(null);
    }
  };

  const rejectUser = async (id: string) => {
    if (!confirm('Reject this registration? This will delete the account permanently.')) return;
    setActionLoading(id + '_reject');
    try {
      await fetch(`/api/users/${id}/reject`, { method: 'POST' });
      await fetchPending();
    } finally {
      setActionLoading(null);
    }
  };

  const tabs: { id: AdminTab; label: string; icon: typeof Shield; badge?: number }[] = [
    { id: 'users', label: 'User Management', icon: Users },
    { id: 'pending', label: 'Pending Approvals', icon: UserCheck, badge: pendingUsers.length },
    { id: 'audit', label: 'Audit Logs', icon: Shield },
    { id: 'settings', label: 'Settings', icon: Settings },
  ];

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
                tab === t.id ? 'bg-card text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground'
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

        {/* Users Tab */}
        {tab === 'users' && (
          <div className="space-y-4">
            <div className="flex items-center gap-3">
              <div className="relative flex-1 max-w-sm">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                <input value={search} onChange={e => setSearch(e.target.value)}
                  className="w-full pl-9 pr-4 py-2 text-sm border border-border rounded-xl bg-card focus:outline-none focus:ring-2 focus:ring-primary/30"
                  placeholder="Search users by name or email..." />
              </div>
            </div>

            <div className="bg-card border border-border rounded-2xl overflow-hidden">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-border bg-muted/30">
                    {['User', 'Role', 'Department', 'Manager', 'Status', 'Tasks'].map(h => (
                      <th key={h} className="px-4 py-3 text-left text-xs font-semibold text-muted-foreground">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {loadingUsers ? (
                    <tr><td colSpan={6} className="px-4 py-8 text-center text-muted-foreground text-sm">Loading...</td></tr>
                  ) : users.length === 0 ? (
                    <tr><td colSpan={6} className="px-4 py-8 text-center text-muted-foreground text-sm">No users found</td></tr>
                  ) : users.map(user => (
                    <tr key={user.id} className="border-b border-border/50 hover:bg-muted/20 transition-colors">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold text-white flex-shrink-0"
                            style={{ background: 'linear-gradient(135deg, #6366f1, #8b5cf6)' }}>
                            {user.firstName[0]}{user.lastName[0]}
                          </div>
                          <div>
                            <div className="font-medium">{user.firstName} {user.lastName}</div>
                            <div className="text-xs text-muted-foreground">{user.email}</div>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <Badge className={cn('text-xs border-0 capitalize', roleColors[user.role] || 'bg-muted text-muted-foreground')}>
                          {user.role}
                        </Badge>
                      </td>
                      <td className="px-4 py-3 text-sm text-muted-foreground">{user.department?.name || '—'}</td>
                      <td className="px-4 py-3 text-sm text-muted-foreground">
                        {user.manager ? `${user.manager.firstName} ${user.manager.lastName}` : '—'}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-1.5">
                          <div className={cn('w-2 h-2 rounded-full', user.isActive ? 'bg-emerald-500' : 'bg-amber-500')} />
                          <span className={cn('text-xs', user.isActive ? 'text-emerald-600' : 'text-amber-600')}>
                            {user.isActive ? 'Active' : 'Pending'}
                          </span>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-sm text-muted-foreground">
                        {user.tasksAssigned?.length ?? 0} active
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Pending Approvals Tab */}
        {tab === 'pending' && (
          <div className="space-y-4">
            {pendingUsers.length === 0 ? (
              <div className="bg-card border border-border rounded-2xl p-12 text-center">
                <CheckCircle className="w-10 h-10 text-emerald-500 mx-auto mb-3" />
                <div className="text-sm font-medium mb-1">All caught up!</div>
                <div className="text-xs text-muted-foreground">No pending registrations to review.</div>
              </div>
            ) : (
              <>
                <div className="flex items-center gap-2 p-3 bg-amber-500/5 border border-amber-500/20 rounded-xl text-sm">
                  <AlertCircle className="w-4 h-4 text-amber-500 flex-shrink-0" />
                  <span className="text-amber-600">{pendingUsers.length} employee{pendingUsers.length > 1 ? 's' : ''} waiting for approval</span>
                </div>
                <div className="bg-card border border-border rounded-2xl overflow-hidden">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-border bg-muted/30">
                        {['Employee', 'Role', 'Department', 'Requested Manager', 'Registered', 'Actions'].map(h => (
                          <th key={h} className="px-4 py-3 text-left text-xs font-semibold text-muted-foreground">{h}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {pendingUsers.map(user => (
                        <tr key={user.id} className="border-b border-border/50 hover:bg-muted/20 transition-colors">
                          <td className="px-4 py-3">
                            <div className="flex items-center gap-3">
                              <div className="w-8 h-8 rounded-full bg-amber-500/20 flex items-center justify-center text-xs font-bold text-amber-600 flex-shrink-0">
                                {user.firstName[0]}{user.lastName[0]}
                              </div>
                              <div>
                                <div className="font-medium">{user.firstName} {user.lastName}</div>
                                <div className="text-xs text-muted-foreground">{user.email}</div>
                              </div>
                            </div>
                          </td>
                          <td className="px-4 py-3">
                            <Badge className={cn('text-xs border-0 capitalize', roleColors[user.role] || 'bg-muted text-muted-foreground')}>
                              {user.role}
                            </Badge>
                          </td>
                          <td className="px-4 py-3 text-sm text-muted-foreground">{user.department?.name || '—'}</td>
                          <td className="px-4 py-3 text-sm text-muted-foreground">
                            {user.manager ? `${user.manager.firstName} ${user.manager.lastName}` : '—'}
                          </td>
                          <td className="px-4 py-3 text-xs text-muted-foreground">
                            <div className="flex items-center gap-1">
                              <Clock className="w-3 h-3" />
                              {user.createdAt ? new Date(user.createdAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }) : '—'}
                            </div>
                          </td>
                          <td className="px-4 py-3">
                            <div className="flex items-center gap-2">
                              <Button size="sm" onClick={() => approveUser(user.id)}
                                disabled={actionLoading === user.id + '_approve'}
                                className="h-7 text-xs bg-emerald-500 hover:bg-emerald-600 text-white gap-1">
                                <CheckCircle className="w-3 h-3" />
                                {actionLoading === user.id + '_approve' ? 'Approving...' : 'Approve'}
                              </Button>
                              <Button size="sm" variant="outline" onClick={() => rejectUser(user.id)}
                                disabled={actionLoading === user.id + '_reject'}
                                className="h-7 text-xs text-red-500 border-red-500/30 hover:bg-red-500/10 gap-1">
                                <XCircle className="w-3 h-3" />
                                Reject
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

        {/* Audit Logs Tab */}
        {tab === 'audit' && (
          <div className="space-y-4">
            <div className="bg-card border border-border rounded-2xl p-8 text-center text-muted-foreground text-sm">
              Audit logs are recorded in the database. Connect to Prisma Studio to view: <code className="text-xs bg-muted px-2 py-1 rounded">npx prisma studio</code>
            </div>
          </div>
        )}

        {/* Settings Tab */}
        {tab === 'settings' && (
          <div className="space-y-4 max-w-2xl">
            {[
              { title: 'Effort Entry Window', desc: 'Max days employees can log effort in the future', value: '2 days' },
              { title: 'Weekly Hours Threshold', desc: 'Hours above this trigger overtime alert', value: '45 hours' },
              { title: 'Burnout Alert Threshold', desc: 'Risk score above this notifies manager', value: '60 points' },
              { title: 'Registration Approval', desc: 'New employees require manager approval before login', value: 'Enabled' },
              { title: 'Email Notifications', desc: 'Send email on key events (approval, task assign, etc.)', value: process.env.EMAIL_HOST ? 'Configured' : 'Console only (dev)' },
            ].map(setting => (
              <div key={setting.title} className="flex items-center justify-between p-4 bg-card border border-border rounded-2xl">
                <div>
                  <div className="font-medium text-sm">{setting.title}</div>
                  <div className="text-xs text-muted-foreground mt-0.5">{setting.desc}</div>
                </div>
                <div className="text-sm text-muted-foreground">{setting.value}</div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
