'use client';

import { useState, useEffect, useCallback } from 'react';
import {
  Users, AlertTriangle, CheckSquare, Activity, Brain, Cpu, ArrowRight,
  Search, UserMinus, UserPlus, X, Loader2
} from 'lucide-react';
import { Topbar } from '@/components/layout/Topbar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

interface TeamMember {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  role: string;
  department?: { name: string } | null;
  skills: { skill: { name: string } }[];
  tasksAssigned: { id: string }[];
  burnoutSnapshots: { riskBand: string; riskScore: number }[];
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

interface CurrentUser {
  id: string;
  role: string;
}

const burnoutBandColor: Record<string, { bg: string; text: string; border: string }> = {
  low: { bg: 'bg-emerald-500/10', text: 'text-emerald-600', border: 'border-emerald-500/20' },
  medium: { bg: 'bg-amber-500/10', text: 'text-amber-600', border: 'border-amber-500/20' },
  high: { bg: 'bg-red-500/10', text: 'text-red-600', border: 'border-red-500/20' },
  critical: { bg: 'bg-red-900/20', text: 'text-red-500', border: 'border-red-500/30' },
};

export default function TeamPage() {
  const [currentUser, setCurrentUser] = useState<CurrentUser | null>(null);
  const [team, setTeam] = useState<TeamMember[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState<string | null>(null);

  // Add member dialog
  const [showAddDialog, setShowAddDialog] = useState(false);
  const [availableUsers, setAvailableUsers] = useState<AvailableUser[]>([]);
  const [availableSearch, setAvailableSearch] = useState('');
  const [availableLoading, setAvailableLoading] = useState(false);
  const [addLoading, setAddLoading] = useState<string | null>(null);

  const fetchCurrentUser = useCallback(async () => {
    const res = await fetch('/api/auth/me');
    if (res.ok) setCurrentUser(await res.json());
  }, []);

  const fetchTeam = useCallback(async () => {
    if (!currentUser) return;
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (['manager', 'admin', 'executive'].includes(currentUser.role)) {
        params.set('managerId', currentUser.id);
      }
      if (search) params.set('search', search);
      const res = await fetch(`/api/users?${params}`);
      const data = await res.json();
      setTeam(Array.isArray(data) ? data : []);
    } finally {
      setLoading(false);
    }
  }, [currentUser, search]);

  const fetchAvailableUsers = useCallback(async () => {
    setAvailableLoading(true);
    try {
      const res = await fetch('/api/users/available');
      if (res.ok) setAvailableUsers(await res.json());
    } finally {
      setAvailableLoading(false);
    }
  }, []);

  useEffect(() => { fetchCurrentUser(); }, [fetchCurrentUser]);
  useEffect(() => { if (currentUser) fetchTeam(); }, [currentUser, fetchTeam]);

  const openAddDialog = () => {
    setShowAddDialog(true);
    setAvailableSearch('');
    fetchAvailableUsers();
  };

  const addToTeam = async (userId: string) => {
    setAddLoading(userId);
    try {
      await fetch(`/api/users/${userId}/allocate`, { method: 'POST' });
      await fetchAvailableUsers();
      await fetchTeam();
    } finally {
      setAddLoading(null);
    }
  };

  const deallocate = async (memberId: string, name: string) => {
    if (!confirm(`Remove ${name} from your team? They will no longer report to you.`)) return;
    setActionLoading(memberId);
    try {
      await fetch(`/api/users/${memberId}/deallocate`, { method: 'POST' });
      await fetchTeam();
    } finally {
      setActionLoading(null);
    }
  };

  const isManager = currentUser && ['manager', 'admin', 'executive'].includes(currentUser.role);
  const atRisk = team.filter(m => {
    const snap = m.burnoutSnapshots[0];
    return snap && (snap.riskBand === 'high' || snap.riskBand === 'critical');
  });

  const filteredAvailable = availableUsers.filter(u =>
    `${u.firstName} ${u.lastName} ${u.email}`.toLowerCase().includes(availableSearch.toLowerCase())
  );

  return (
    <div>
      <Topbar title="Team Management" />
      <div className="p-6 space-y-6">
        {/* Stats */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            { label: 'Team Size', value: team.length, icon: Users, color: 'text-indigo-500', bg: 'bg-indigo-500/10' },
            { label: 'Open Tasks', value: team.reduce((s, m) => s + m.tasksAssigned.length, 0), icon: CheckSquare, color: 'text-blue-500', bg: 'bg-blue-500/10' },
            { label: 'At Risk', value: atRisk.length, icon: AlertTriangle, color: 'text-red-500', bg: 'bg-red-500/10', alert: atRisk.length > 0 },
            { label: 'Total Skills', value: new Set(team.flatMap(m => m.skills.map(s => s.skill.name))).size, icon: Activity, color: 'text-emerald-500', bg: 'bg-emerald-500/10' },
          ].map((card) => (
            <div key={card.label} className={cn('bg-card border rounded-2xl p-5', (card as { alert?: boolean }).alert ? 'border-red-500/30' : 'border-border')}>
              <div className="flex items-center justify-between mb-3">
                <span className="text-muted-foreground text-sm">{card.label}</span>
                <div className={cn('p-2 rounded-xl', card.bg)}>
                  <card.icon className={cn('w-4 h-4', card.color)} />
                </div>
              </div>
              <div className="text-2xl font-bold">{card.value}</div>
            </div>
          ))}
        </div>

        {/* Burnout alerts */}
        {atRisk.length > 0 && (
          <div className="p-4 rounded-2xl border border-red-500/30 bg-red-500/5">
            <div className="flex items-center gap-2 mb-3">
              <AlertTriangle className="w-4 h-4 text-red-500" />
              <span className="font-semibold text-red-600 text-sm">Burnout Alerts — {atRisk.length} at high risk</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {atRisk.map(m => {
                const snap = m.burnoutSnapshots[0];
                const bc = burnoutBandColor[snap?.riskBand || 'low'];
                return (
                  <div key={m.id} className="flex items-center gap-3 p-3 rounded-xl bg-red-500/5 border border-red-500/20">
                    <div className="w-8 h-8 rounded-full bg-red-500/20 flex items-center justify-center text-xs font-bold text-red-600">
                      {m.firstName[0]}{m.lastName[0]}
                    </div>
                    <div className="flex-1">
                      <div className="text-sm font-medium">{m.firstName} {m.lastName}</div>
                      <div className="text-xs text-muted-foreground">Score: {snap?.riskScore ?? '—'}/100</div>
                    </div>
                    <Badge className={cn(bc.bg, bc.text, bc.border, 'text-xs capitalize')}>{snap?.riskBand}</Badge>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Team members list */}
        <div className="bg-card border border-border rounded-2xl p-5">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-semibold">Team Members</h3>
            <div className="flex items-center gap-2">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground" />
                <input value={search} onChange={e => setSearch(e.target.value)}
                  className="pl-8 pr-3 py-1.5 text-xs border border-border rounded-lg bg-card focus:outline-none focus:ring-2 focus:ring-primary/30"
                  placeholder="Search team..." />
              </div>
              {isManager && (
                <Button size="sm" onClick={openAddDialog}
                  className="h-8 text-xs gap-1.5 text-white"
                  style={{ background: 'linear-gradient(135deg, #6366f1, #8b5cf6)' }}>
                  <UserPlus className="w-3.5 h-3.5" />
                  Add Member
                </Button>
              )}
            </div>
          </div>

          {loading ? (
            <div className="text-center text-muted-foreground text-sm py-8">Loading team...</div>
          ) : team.length === 0 ? (
            <div className="text-center py-10 space-y-3">
              <Users className="w-10 h-10 text-muted-foreground/30 mx-auto" />
              <div className="text-muted-foreground text-sm">
                {search ? `No members matching "${search}"` : 'No team members yet'}
              </div>
              {isManager && !search && (
                <Button size="sm" onClick={openAddDialog}
                  className="text-xs gap-1.5 text-white"
                  style={{ background: 'linear-gradient(135deg, #6366f1, #8b5cf6)' }}>
                  <UserPlus className="w-3.5 h-3.5" />
                  Add your first team member
                </Button>
              )}
            </div>
          ) : (
            <div className="space-y-2">
              {team.map((member) => {
                const snap = member.burnoutSnapshots[0];
                const bc = burnoutBandColor[snap?.riskBand || 'low'];
                return (
                  <div key={member.id} className="flex items-center gap-4 p-3 rounded-xl hover:bg-muted/50 transition-colors">
                    <div className="w-9 h-9 rounded-full flex items-center justify-center text-sm font-bold text-white flex-shrink-0"
                      style={{ background: 'linear-gradient(135deg, #6366f1, #8b5cf6)' }}>
                      {member.firstName[0]}{member.lastName[0]}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="text-sm font-medium">{member.firstName} {member.lastName}</div>
                      <div className="text-xs text-muted-foreground capitalize">{member.role} · {member.tasksAssigned.length} active tasks · {member.department?.name || '—'}</div>
                    </div>
                    <div className="hidden md:flex items-center gap-1.5 flex-1 max-w-48">
                      {member.skills.slice(0, 3).map((s, i) => (
                        <Badge key={i} variant="secondary" className="text-xs">{s.skill.name}</Badge>
                      ))}
                      {member.skills.length > 3 && (
                        <Badge variant="secondary" className="text-xs">+{member.skills.length - 3}</Badge>
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      {snap && (
                        <Badge className={cn('text-[10px] border capitalize', bc.bg, bc.text, bc.border)}>
                          {snap.riskBand}
                        </Badge>
                      )}
                      {isManager && currentUser.id !== member.id && (
                        <Button variant="ghost" size="sm"
                          onClick={() => deallocate(member.id, `${member.firstName} ${member.lastName}`)}
                          disabled={actionLoading === member.id}
                          className="h-7 text-xs text-red-500 hover:text-red-600 hover:bg-red-500/10 gap-1">
                          <UserMinus className="w-3 h-3" />
                          {actionLoading === member.id ? '...' : 'Remove'}
                        </Button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Add Member Dialog */}
      {showAddDialog && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="bg-card border border-border rounded-2xl w-full max-w-md shadow-2xl">
            <div className="flex items-center justify-between p-5 border-b border-border">
              <div>
                <h3 className="font-semibold">Add Team Member</h3>
                <p className="text-xs text-muted-foreground mt-0.5">Select an employee to add to your team</p>
              </div>
              <Button variant="ghost" size="sm" className="w-8 h-8 p-0" onClick={() => setShowAddDialog(false)}>
                <X className="w-4 h-4" />
              </Button>
            </div>

            <div className="p-4 border-b border-border">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground" />
                <input
                  value={availableSearch}
                  onChange={e => setAvailableSearch(e.target.value)}
                  className="w-full pl-8 pr-3 py-2 text-sm border border-border rounded-xl bg-card focus:outline-none focus:ring-2 focus:ring-primary/30"
                  placeholder="Search by name or email..."
                  autoFocus
                />
              </div>
            </div>

            <div className="max-h-72 overflow-y-auto">
              {availableLoading ? (
                <div className="flex items-center justify-center py-10 gap-2 text-muted-foreground text-sm">
                  <Loader2 className="w-4 h-4 animate-spin" /> Loading...
                </div>
              ) : filteredAvailable.length === 0 ? (
                <div className="py-10 text-center text-muted-foreground text-sm">
                  {availableSearch ? `No results for "${availableSearch}"` : 'No unallocated employees available'}
                </div>
              ) : (
                <div className="p-2 space-y-1">
                  {filteredAvailable.map(user => (
                    <div key={user.id}
                      className="flex items-center gap-3 p-3 rounded-xl hover:bg-muted/50 transition-colors">
                      <div className="w-9 h-9 rounded-full flex items-center justify-center text-sm font-bold text-white flex-shrink-0"
                        style={{ background: 'linear-gradient(135deg, #6366f1, #8b5cf6)' }}>
                        {user.firstName[0]}{user.lastName[0]}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="text-sm font-medium">{user.firstName} {user.lastName}</div>
                        <div className="text-xs text-muted-foreground">
                          {user.email} · {user.department?.name || 'No dept'}
                          {user.manager && <span className="text-amber-500"> · reports to {user.manager.firstName}</span>}
                        </div>
                      </div>
                      <Button size="sm"
                        onClick={() => addToTeam(user.id)}
                        disabled={addLoading === user.id}
                        className="h-7 text-xs text-white gap-1 flex-shrink-0"
                        style={{ background: '#6366f1' }}>
                        {addLoading === user.id
                          ? <Loader2 className="w-3 h-3 animate-spin" />
                          : <><UserPlus className="w-3 h-3" /> Add</>}
                      </Button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="p-4 border-t border-border flex justify-end">
              <Button variant="outline" size="sm" onClick={() => setShowAddDialog(false)}>
                Done
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
