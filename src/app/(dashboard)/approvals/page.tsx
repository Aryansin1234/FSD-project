'use client';

import { useState, useEffect, useCallback } from 'react';
import { UserCheck, AlertCircle, CheckCircle, XCircle, Clock, ChevronRight } from 'lucide-react';
import { Topbar } from '@/components/layout/Topbar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

interface PendingUser {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  role: string;
  createdAt: string;
  department?: { name: string } | null;
  manager?: { firstName: string; lastName: string } | null;
}

const roleColors: Record<string, string> = {
  employee:  'bg-blue-500/10 text-blue-600',
  manager:   'bg-indigo-500/10 text-indigo-600',
  admin:     'bg-red-500/10 text-red-600',
  executive: 'bg-amber-500/10 text-amber-600',
};

export default function ApprovalsPage() {
  const [pending,       setPending]       = useState<PendingUser[]>([]);
  const [loading,       setLoading]       = useState(true);
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [confirmApprove, setConfirmApprove] = useState<PendingUser | null>(null);
  const [confirmReject,  setConfirmReject]  = useState<PendingUser | null>(null);

  const fetchPending = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/users/pending');
      const data = await res.json();
      setPending(Array.isArray(data) ? data : []);
    } finally { setLoading(false); }
  }, []);

  useEffect(() => { fetchPending(); }, [fetchPending]);

  const doApprove = async (id: string) => {
    setConfirmApprove(null);
    setActionLoading(id + '_approve');
    try {
      await fetch(`/api/users/${id}/approve`, { method: 'POST' });
      await fetchPending();
    } finally { setActionLoading(null); }
  };

  const doReject = async (id: string) => {
    setConfirmReject(null);
    setActionLoading(id + '_reject');
    try {
      await fetch(`/api/users/${id}/reject`, { method: 'POST' });
      await fetchPending();
    } finally { setActionLoading(null); }
  };

  return (
    <>
      <div>
        <Topbar title="Approvals" />
        <div className="p-6 space-y-6">

        {/* Header summary */}
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-indigo-500/10 flex items-center justify-center flex-shrink-0">
            <UserCheck className="w-5 h-5 text-indigo-500" />
          </div>
          <div>
            <h2 className="font-semibold">Pending Registrations</h2>
            <p className="text-sm text-muted-foreground">
              {loading ? 'Loading…' : pending.length === 0
                ? 'All caught up — no pending requests.'
                : `${pending.length} employee${pending.length !== 1 ? 's' : ''} waiting for your approval`}
            </p>
          </div>
        </div>

        {/* Alert banner */}
        {!loading && pending.length > 0 && (
          <div className="flex items-center gap-2.5 px-4 py-3 rounded-xl bg-amber-500/5 border border-amber-500/20 text-sm">
            <AlertCircle className="w-4 h-4 text-amber-500 flex-shrink-0" />
            <span className="text-amber-700 dark:text-amber-400">
              New employees cannot log in until their registration is approved.
            </span>
          </div>
        )}

        {/* List */}
        {loading ? (
          <div className="space-y-3">
            {[1,2].map(i => (
              <div key={i} className="bg-card border border-border rounded-2xl p-5 animate-pulse">
                <div className="h-4 bg-muted rounded w-1/3 mb-2" />
                <div className="h-3 bg-muted rounded w-1/2" />
              </div>
            ))}
          </div>
        ) : pending.length === 0 ? (
          <div className="bg-card border border-border rounded-2xl p-14 text-center">
            <CheckCircle className="w-10 h-10 text-emerald-500 mx-auto mb-3" />
            <div className="font-medium mb-1">All caught up!</div>
            <div className="text-sm text-muted-foreground">No pending registrations to review.</div>
          </div>
        ) : (
          <div className="bg-card border border-border rounded-2xl overflow-hidden">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border bg-muted/30">
                  {['Employee', 'Role', 'Department', 'Manager Requested', 'Registered', 'Actions'].map(h => (
                    <th key={h} className="px-4 py-3 text-left text-xs font-semibold text-muted-foreground">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {pending.map(user => (
                  <tr key={user.id} className="border-b border-border/50 hover:bg-muted/20 transition-colors">
                    {/* Employee */}
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded-full bg-amber-500/15 flex items-center justify-center text-xs font-bold text-amber-600 flex-shrink-0">
                          {user.firstName[0]}{user.lastName[0]}
                        </div>
                        <div>
                          <div className="font-medium">{user.firstName} {user.lastName}</div>
                          <div className="text-xs text-muted-foreground">{user.email}</div>
                        </div>
                      </div>
                    </td>

                    {/* Role */}
                    <td className="px-4 py-3">
                      <Badge className={cn('text-xs border-0 capitalize', roleColors[user.role] ?? 'bg-muted text-muted-foreground')}>
                        {user.role}
                      </Badge>
                    </td>

                    {/* Department */}
                    <td className="px-4 py-3 text-sm text-muted-foreground">
                      {user.department?.name ?? '—'}
                    </td>

                    {/* Manager */}
                    <td className="px-4 py-3 text-sm text-muted-foreground">
                      {user.manager ? `${user.manager.firstName} ${user.manager.lastName}` : '—'}
                    </td>

                    {/* Date */}
                    <td className="px-4 py-3 text-xs text-muted-foreground">
                      <div className="flex items-center gap-1">
                        <Clock className="w-3 h-3" />
                        {user.createdAt
                          ? new Date(user.createdAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })
                          : '—'}
                      </div>
                    </td>

                    {/* Actions */}
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <Button size="sm" onClick={() => setConfirmApprove(user)}
                          disabled={actionLoading === user.id + '_approve'}
                          className="h-7 text-xs bg-emerald-500 hover:bg-emerald-600 text-white gap-1">
                          <CheckCircle className="w-3 h-3" />
                          {actionLoading === user.id + '_approve' ? 'Approving…' : 'Approve'}
                        </Button>
                        <Button size="sm" variant="outline" onClick={() => setConfirmReject(user)}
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
        )}
      </div>
    </div>

      {confirmApprove && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4">
          <div className="bg-card border border-border rounded-2xl p-6 w-full max-w-sm shadow-2xl">
            <div className="flex items-center gap-3 mb-4">
              <div className="w-10 h-10 rounded-full bg-emerald-500/10 flex items-center justify-center flex-shrink-0">
                <CheckCircle className="w-5 h-5 text-emerald-500" />
              </div>
              <div>
                <h2 className="font-semibold">Approve Registration</h2>
                <p className="text-xs text-muted-foreground mt-0.5">
                  {confirmApprove.firstName} {confirmApprove.lastName}
                </p>
              </div>
            </div>
            <p className="text-sm text-muted-foreground mb-5">
              <strong>{confirmApprove.firstName}</strong> will be notified by email and can log in immediately after approval.
            </p>
            <div className="flex gap-3">
              <Button variant="outline" className="flex-1" onClick={() => setConfirmApprove(null)}>
                Cancel
              </Button>
              <Button
                className="flex-1 bg-emerald-500 hover:bg-emerald-600 text-white"
                disabled={actionLoading === confirmApprove.id + '_approve'}
                onClick={() => doApprove(confirmApprove.id)}
              >
                {actionLoading === confirmApprove.id + '_approve' ? 'Approving…' : 'Approve'}
              </Button>
            </div>
          </div>
        </div>
      )}

      {confirmReject && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4">
          <div className="bg-card border border-border rounded-2xl p-6 w-full max-w-sm shadow-2xl">
            <div className="flex items-center gap-3 mb-4">
              <div className="w-10 h-10 rounded-full bg-red-500/10 flex items-center justify-center flex-shrink-0">
                <XCircle className="w-5 h-5 text-red-500" />
              </div>
              <div>
                <h2 className="font-semibold">Reject Registration</h2>
                <p className="text-xs text-muted-foreground mt-0.5">
                  {confirmReject.firstName} {confirmReject.lastName}
                </p>
              </div>
            </div>
            <p className="text-sm text-muted-foreground mb-5">
              This will <strong>permanently delete</strong> {confirmReject.firstName}'s account. They will need to register again. This cannot be undone.
            </p>
            <div className="flex gap-3">
              <Button variant="outline" className="flex-1" onClick={() => setConfirmReject(null)}>
                Cancel
              </Button>
              <Button
                className="flex-1 bg-red-500 hover:bg-red-600 text-white"
                disabled={actionLoading === confirmReject.id + '_reject'}
                onClick={() => doReject(confirmReject.id)}
              >
                {actionLoading === confirmReject.id + '_reject' ? 'Rejecting…' : 'Reject'}
              </Button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
