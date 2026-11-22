'use client';

import { useState, useEffect, useCallback } from 'react';
import {
  Users, AlertTriangle, CheckSquare, Activity, Brain, Cpu, ArrowRight,
  Search, UserMinus, UserPlus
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

  useEffect(() => { fetchCurrentUser(); }, [fetchCurrentUser]);
  useEffect(() => { if (currentUser) fetchTeam(); }, [currentUser, fetchTeam]);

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
            </div>
          </div>

          {loading ? (
            <div className="text-center text-muted-foreground text-sm py-8">Loading team...</div>
          ) : team.length === 0 ? (
            <div className="text-center text-muted-foreground text-sm py-8">
              {search ? `No members matching "${search}"` : 'No team members found'}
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
                    {/* Skills */}
                    <div className="hidden md:flex items-center gap-1.5 flex-1 max-w-48">
                      {member.skills.slice(0, 3).map((s, i) => (
                        <Badge key={i} variant="secondary" className="text-xs">{s.skill.name}</Badge>
                      ))}
                      {member.skills.length > 3 && (
                        <Badge variant="secondary" className="text-xs">+{member.skills.length - 3}</Badge>
                      )}
                    </div>
                    {/* Burnout badge */}
                    <div className="flex items-center gap-2">
                      {snap && (
                        <Badge className={cn('text-[10px] border capitalize', bc.bg, bc.text, bc.border)}>
                          {snap.riskBand}
                        </Badge>
                      )}
                      {/* De-allocate button (managers only) */}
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
    </div>
  );
}
