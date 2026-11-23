'use client';

import { useState, useEffect, useCallback } from 'react';
import {
  Clock, Plus, ChevronLeft, ChevronRight, Play, Square,
  AlertCircle, Check, Loader2, CheckCircle, XCircle, X
} from 'lucide-react';
import { Topbar } from '@/components/layout/Topbar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { AppSelect } from '@/components/ui/app-select';
import { cn } from '@/lib/utils';

interface Task { id: string; title: string; project: { name: string }; }
interface EffortLog {
  id: string;
  taskId: string;
  date: string;
  hours: number;
  notes?: string | null;
  status: 'draft' | 'submitted' | 'approved' | 'rejected';
  task: { title: string; project: { name: string } };
}
interface PendingLog extends EffortLog {
  user: { id: string; firstName: string; lastName: string; email: string };
}
interface CurrentUser { id: string; role: string; }

const statusConfig = {
  draft: { label: 'Draft', color: 'text-muted-foreground', bg: 'bg-muted' },
  submitted: { label: 'Submitted', color: 'text-blue-600', bg: 'bg-blue-500/10' },
  approved: { label: 'Approved', color: 'text-emerald-600', bg: 'bg-emerald-500/10' },
  rejected: { label: 'Rejected', color: 'text-red-600', bg: 'bg-red-500/10' },
};

function getWeekStart(date: Date): Date {
  const d = new Date(date);
  const day = d.getDay();
  const diff = d.getDate() - day + (day === 0 ? -6 : 1);
  d.setDate(diff);
  d.setHours(0, 0, 0, 0);
  return d;
}

/** Format a Date as YYYY-MM-DD using LOCAL timezone (not UTC) */
function formatDate(d: Date): string {
  const year  = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day   = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export default function EffortPage() {
  const [currentUser, setCurrentUser] = useState<CurrentUser | null>(null);
  const [myTasks, setMyTasks] = useState<Task[]>([]);
  const [logs, setLogs] = useState<EffortLog[]>([]);
  const [pendingLogs, setPendingLogs] = useState<PendingLog[]>([]);
  const [weekOffset, setWeekOffset] = useState(0);
  const [loading, setLoading] = useState(true);
  const [submitLoading, setSubmitLoading] = useState(false);
  const [actionLoading, setActionLoading] = useState<string | null>(null);

  // Quick log form
  const [logTaskId, setLogTaskId] = useState('');
  const [logHours, setLogHours] = useState('');
  const [logDate, setLogDate] = useState(formatDate(new Date()));
  const [logNotes, setLogNotes] = useState('');
  const [logError, setLogError] = useState('');
  const [logSuccess, setLogSuccess] = useState(false);

  // Edit/Delete log
  const [editLog, setEditLog] = useState<{ id: string; hours: number; notes: string } | null>(null);
  const [editLogLoading, setEditLogLoading] = useState(false);
  const [deleteLogId, setDeleteLogId] = useState<string | null>(null);
  const [deleteLogLoading, setDeleteLogLoading] = useState(false);

  // Timer
  const [timerRunning, setTimerRunning] = useState(false);
  const [timerSeconds, setTimerSeconds] = useState(0);
  const [timerRef, setTimerRef] = useState<NodeJS.Timeout | null>(null);

  const weekStart = (() => {
    const base = getWeekStart(new Date());
    base.setDate(base.getDate() + weekOffset * 7);
    return base;
  })();
  const weekEnd = new Date(weekStart);
  weekEnd.setDate(weekEnd.getDate() + 6);

  const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'];
  const DATES = Array.from({ length: 5 }, (_, i) => {
    const d = new Date(weekStart);
    d.setDate(d.getDate() + i);
    return { label: d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }), iso: formatDate(d) };
  });

  // Max date = today + 2 days (local)
  const maxDate = new Date();
  maxDate.setDate(maxDate.getDate() + 2);
  const maxDateStr = formatDate(maxDate);

  const isManager = currentUser && ['manager', 'admin', 'executive'].includes(currentUser.role);

  const fetchMe = useCallback(async () => {
    const res = await fetch('/api/auth/me');
    if (res.ok) {
      const data = await res.json();
      setCurrentUser(data);
    }
  }, []);

  const fetchTasks = useCallback(async () => {
    if (!currentUser) return;
    // Fetch both assigned tasks AND tasks created by this user
    const [assignedRes, createdRes] = await Promise.all([
      fetch(`/api/tasks?assignedTo=${currentUser.id}`),
      fetch(`/api/tasks?createdBy=${currentUser.id}`),
    ]);
    const [assigned, created] = await Promise.all([
      assignedRes.ok ? assignedRes.json() : [],
      createdRes.ok  ? createdRes.json()  : [],
    ]);
    // Merge + deduplicate by id
    const all = [...(Array.isArray(assigned) ? assigned : []), ...(Array.isArray(created) ? created : [])];
    const seen = new Set<string>();
    setMyTasks(all.filter(t => { if (seen.has(t.id)) return false; seen.add(t.id); return true; }));
  }, [currentUser]);

  const fetchLogs = useCallback(async () => {
    if (!currentUser) return;
    setLoading(true);
    try {
      const res = await fetch(`/api/effort?userId=${currentUser.id}&weekStart=${formatDate(weekStart)}`);
      const data = await res.json();
      setLogs(Array.isArray(data) ? data.map((l: EffortLog) => ({ ...l, hours: Number(l.hours) })) : []);
    } finally {
      setLoading(false);
    }
  }, [currentUser, weekStart.toISOString()]);

  const fetchPendingLogs = useCallback(async () => {
    if (!isManager) return;
    const res = await fetch('/api/effort/pending');
    if (res.ok) {
      const data = await res.json();
      setPendingLogs(Array.isArray(data) ? data.map((l: PendingLog) => ({ ...l, hours: Number(l.hours) })) : []);
    }
  }, [isManager]);

  useEffect(() => { fetchMe(); }, [fetchMe]);
  useEffect(() => { if (currentUser) { fetchTasks(); fetchPendingLogs(); } }, [currentUser, fetchTasks, fetchPendingLogs]);
  useEffect(() => { if (currentUser) fetchLogs(); }, [currentUser, weekOffset, fetchLogs]);

  const totalWeekly = logs.reduce((s, l) => s + l.hours, 0);
  const approvedHours = logs.filter(l => l.status === 'approved').reduce((s, l) => s + l.hours, 0);
  const pendingCount = logs.filter(l => l.status === 'submitted').length;

  const formatTime = (sec: number) => {
    const h = Math.floor(sec / 3600);
    const m = Math.floor((sec % 3600) / 60);
    const s = sec % 60;
    return `${h.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  };

  const toggleTimer = () => {
    if (timerRunning) {
      if (timerRef) clearInterval(timerRef);
      setTimerRunning(false);
    } else {
      const ref = setInterval(() => setTimerSeconds(s => s + 1), 1000);
      setTimerRef(ref);
      setTimerRunning(true);
    }
  };

  const handleEditLog = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editLog) return;
    setEditLogLoading(true);
    try {
      const log = logs.find(l => l.id === editLog.id);
      if (!log) return;
      await fetch('/api/effort', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          taskId: log.taskId,
          date: log.date.split('T')[0],
          hours: editLog.hours,
          notes: editLog.notes,
        }),
      });
      setEditLog(null);
      await fetchLogs();
    } finally {
      setEditLogLoading(false);
    }
  };

  const handleDeleteLog = async () => {
    if (!deleteLogId) return;
    setDeleteLogLoading(true);
    try {
      await fetch(`/api/effort/${deleteLogId}`, { method: 'DELETE' });
      setDeleteLogId(null);
      await fetchLogs();
    } finally {
      setDeleteLogLoading(false);
    }
  };

  const submitLog = async (e: React.FormEvent) => {
    e.preventDefault();
    setLogError('');
    setLogSuccess(false);
    if (!logTaskId || !logHours || Number(logHours) <= 0 || !logDate) {
      setLogError('Task, hours (> 0) and date are required');
      return;
    }
    if (new Date(logDate) > new Date(maxDateStr)) {
      setLogError('Cannot log effort more than 2 days in the future');
      return;
    }
    const res = await fetch('/api/effort', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ taskId: logTaskId, date: logDate, hours: Number(logHours), notes: logNotes }),
    });
    if (res.ok) {
      setLogHours('');
      setLogNotes('');
      setLogSuccess(true);
      setTimeout(() => setLogSuccess(false), 2000);
      await fetchLogs();
    } else {
      const data = await res.json();
      setLogError(data.error || 'Failed to log effort');
    }
  };

  const [showSubmitModal, setShowSubmitModal] = useState<'no_drafts' | 'already_submitted' | null>(null);

  const submitWeek = async () => {
    const draftLogs      = logs.filter(l => l.status === 'draft');
    const submittedLogs  = logs.filter(l => l.status === 'submitted');

    if (draftLogs.length === 0 && logs.length === 0) {
      setShowSubmitModal('no_drafts');
      return;
    }
    if (draftLogs.length === 0 && submittedLogs.length > 0) {
      setShowSubmitModal('already_submitted');
      return;
    }
    if (draftLogs.length === 0) {
      setShowSubmitModal('no_drafts');
      return;
    }

    setSubmitLoading(true);
    try {
      await fetch('/api/effort/submit-week', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ weekStart: formatDate(weekStart) }),
      });
      await fetchLogs();
    } finally {
      setSubmitLoading(false);
    }
  };

  const approveLog = async (id: string) => {
    setActionLoading(id + '_approve');
    try {
      await fetch(`/api/effort/${id}/approve`, { method: 'PATCH' });
      await fetchPendingLogs();
    } finally {
      setActionLoading(null);
    }
  };

  const rejectLog = async (id: string) => {
    setActionLoading(id + '_reject');
    try {
      await fetch(`/api/effort/${id}/reject`, { method: 'PATCH' });
      await fetchPendingLogs();
    } finally {
      setActionLoading(null);
    }
  };

  return (
    <div>
      <Topbar title="Effort Log" />
      <div className="p-6 space-y-6">
        {/* Stats */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            { label: 'Hours This Week', value: `${totalWeekly.toFixed(1)}h`, sub: 'of 40h target', color: 'text-indigo-500' },
            { label: 'Approved', value: `${approvedHours.toFixed(1)}h`, sub: 'manager approved', color: 'text-emerald-500' },
            { label: 'Pending Review', value: pendingCount, sub: 'entries submitted', color: 'text-blue-500' },
            { label: 'Utilization', value: `${Math.round((totalWeekly / 40) * 100)}%`, sub: 'of 40h capacity', color: 'text-amber-500' },
          ].map(s => (
            <div key={s.label} className="bg-card border border-border rounded-2xl p-5">
              <div className={cn('text-2xl font-bold mb-1', s.color)}>{s.value}</div>
              <div className="text-sm font-medium mb-0.5">{s.label}</div>
              <div className="text-xs text-muted-foreground">{s.sub}</div>
            </div>
          ))}
        </div>

        {/* Manager pending approvals section */}
        {isManager && pendingLogs.length > 0 && (
          <div className="bg-card border border-border rounded-2xl p-5">
            <div className="flex items-center gap-2 mb-4">
              <AlertCircle className="w-4 h-4 text-amber-500" />
              <h3 className="font-semibold">Pending Timesheet Approvals ({pendingLogs.length})</h3>
            </div>
            <div className="space-y-2">
              {pendingLogs.map(log => (
                <div key={log.id} className="flex items-center gap-4 p-3 rounded-xl border border-border">
                  <div className="w-8 h-8 rounded-full bg-indigo-500/20 flex items-center justify-center text-xs font-bold text-indigo-600 flex-shrink-0">
                    {log.user.firstName[0]}{log.user.lastName[0]}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="text-sm font-medium">{log.user.firstName} {log.user.lastName}</div>
                    <div className="text-xs text-muted-foreground">
                      {log.task.title} · {log.task.project.name} · {new Date(log.date).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })} · <strong>{log.hours}h</strong>
                    </div>
                    {log.notes && <div className="text-xs text-muted-foreground/70 mt-0.5">{log.notes}</div>}
                  </div>
                  <div className="flex items-center gap-2 flex-shrink-0">
                    <Button size="sm" onClick={() => approveLog(log.id)}
                      disabled={actionLoading === log.id + '_approve'}
                      className="h-7 text-xs bg-emerald-500 hover:bg-emerald-600 text-white gap-1">
                      <CheckCircle className="w-3 h-3" />
                      {actionLoading === log.id + '_approve' ? '...' : 'Approve'}
                    </Button>
                    <Button size="sm" variant="outline" onClick={() => rejectLog(log.id)}
                      disabled={actionLoading === log.id + '_reject'}
                      className="h-7 text-xs text-red-500 border-red-500/30 hover:bg-red-500/10 gap-1">
                      <XCircle className="w-3 h-3" />
                      Reject
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Timer + Quick Log */}
          <div className="space-y-4">
            {/* Timer */}
            <div className="bg-card border border-border rounded-2xl p-5">
              <h3 className="font-semibold mb-4">Time Tracker</h3>
              <div className="text-center mb-4">
                <div className={cn('text-4xl font-mono font-bold mb-4 transition-colors',
                  timerRunning ? 'text-indigo-500' : 'text-foreground')}>
                  {formatTime(timerSeconds)}
                </div>
                <div className="flex items-center gap-2 justify-center">
                  <Button size="lg" className={cn('gap-2 px-6', timerRunning ? 'bg-red-500 hover:bg-red-600 text-white' : '')}
                    style={!timerRunning ? { background: 'linear-gradient(135deg, #6366f1, #8b5cf6)', color: 'white' } : {}}
                    onClick={toggleTimer}>
                    {timerRunning ? <><Square className="w-4 h-4" /> Stop</> : <><Play className="w-4 h-4" /> Start</>}
                  </Button>
                  {timerSeconds > 0 && !timerRunning && (
                    <Button variant="outline" size="sm" onClick={() => setTimerSeconds(0)}>Reset</Button>
                  )}
                </div>
              </div>
            </div>

            {/* Quick log */}
            <div className="bg-card border border-border rounded-2xl p-5">
              <h3 className="font-semibold mb-4">Quick Log</h3>
              <form onSubmit={submitLog} className="space-y-3">
                <div>
                  <label className="text-xs text-muted-foreground mb-1.5 block">Task</label>
                  <AppSelect
                    value={logTaskId}
                    onChange={setLogTaskId}
                    options={myTasks.map(t => ({ value: t.id, label: `${t.title}  ·  ${t.project.name}` }))}
                    placeholder="Select task..."
                  />
                </div>

                {/* Hours — quick pick + custom */}
                <div>
                  <label className="text-xs text-muted-foreground mb-1.5 block">Hours</label>
                  <div className="flex items-center gap-1.5 flex-wrap mb-2">
                    {[0.5, 1, 2, 3, 4, 6, 8].map(h => (
                      <button
                        key={h}
                        type="button"
                        onClick={() => setLogHours(String(h))}
                        className={cn(
                          'px-2.5 py-1 rounded-lg text-xs font-medium border transition-all',
                          logHours === String(h)
                            ? 'bg-indigo-500 text-white border-indigo-500'
                            : 'border-border text-muted-foreground hover:border-indigo-500/40 hover:text-foreground'
                        )}
                      >
                        {h}h
                      </button>
                    ))}
                    <input
                      type="number"
                      value={[0.5,1,2,3,4,6,8].includes(Number(logHours)) ? '' : logHours}
                      onChange={e => setLogHours(e.target.value)}
                      className="w-16 px-2 py-1 text-xs border border-border rounded-lg bg-background focus:outline-none focus:ring-2 focus:ring-primary/30 text-center"
                      placeholder="Custom"
                      min="0.1" max="24" step="0.5"
                    />
                  </div>
                </div>

                <div>
                  <label className="text-xs text-muted-foreground mb-1.5 block">Date</label>
                  <input type="date" value={logDate} onChange={e => setLogDate(e.target.value)}
                    max={maxDateStr}
                    className="w-full p-2 text-sm border border-border rounded-xl bg-background focus:outline-none focus:ring-2 focus:ring-primary/30" required />
                </div>
                <div>
                  <label className="text-xs text-muted-foreground mb-1.5 block">Notes (optional)</label>
                  <textarea value={logNotes} onChange={e => setLogNotes(e.target.value)}
                    className="w-full p-2 text-sm border border-border rounded-xl bg-card resize-none focus:outline-none focus:ring-2 focus:ring-primary/30"
                    rows={2} placeholder="What did you work on?" />
                </div>
                {logError && <div className="text-red-500 text-xs">{logError}</div>}
                {logSuccess && <div className="text-emerald-500 text-xs flex items-center gap-1"><Check className="w-3 h-3" /> Logged!</div>}
                <div className="text-xs text-muted-foreground/60 flex items-center gap-1">
                  <AlertCircle className="w-3 h-3" />
                  Max date: today + 2 days
                </div>
                <Button type="submit" className="w-full text-white"
                  style={{ background: 'linear-gradient(135deg, #6366f1, #8b5cf6)' }}>
                  <Plus className="w-4 h-4 mr-2" /> Log Effort
                </Button>
              </form>
            </div>
          </div>

          {/* Weekly timesheet */}
          <div className="lg:col-span-2">
            <div className="bg-card border border-border rounded-2xl overflow-hidden">
              <div className="px-5 py-4 border-b border-border flex items-center justify-between">
                <h3 className="font-semibold">Weekly Timesheet</h3>
                <div className="flex items-center gap-2">
                  <Button variant="ghost" size="sm" className="w-8 h-8 p-0" onClick={() => setWeekOffset(w => w - 1)}>
                    <ChevronLeft className="w-4 h-4" />
                  </Button>
                  <span className="text-sm text-muted-foreground">
                    {weekStart.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })} – {weekEnd.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                  </span>
                  <Button variant="ghost" size="sm" className="w-8 h-8 p-0" onClick={() => setWeekOffset(w => w + 1)}>
                    <ChevronRight className="w-4 h-4" />
                  </Button>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="bg-muted/30 border-b border-border">
                      <th className="px-4 py-3 text-left text-xs font-medium text-muted-foreground w-48">Task</th>
                      {DAYS.map((d, i) => (
                        <th key={d} className="px-3 py-3 text-center text-xs font-medium text-muted-foreground">
                          <div>{d}</div>
                          <div className="text-[10px] text-muted-foreground/60">{DATES[i]?.label.split(' ')[1]}</div>
                        </th>
                      ))}
                      <th className="px-4 py-3 text-center text-xs font-medium text-muted-foreground">Total</th>
                      <th className="px-4 py-3 text-center text-xs font-medium text-muted-foreground">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {loading ? (
                      <tr><td colSpan={8} className="px-4 py-8 text-center text-muted-foreground text-sm">Loading...</td></tr>
                    ) : myTasks.length === 0 ? (
                      <tr><td colSpan={8} className="px-4 py-8 text-center text-muted-foreground text-sm">No tasks assigned to you this week</td></tr>
                    ) : myTasks.map(task => {
                      const taskLogs = logs.filter(l => l.taskId === task.id);
                      const days = DATES.map(d => {
                        const log = taskLogs.find(l => l.date.startsWith(d.iso));
                        return { hours: log?.hours ?? 0, status: log?.status ?? 'draft', iso: d.iso };
                      });
                      const total = days.reduce((s, d) => s + d.hours, 0);
                      const latestStatus = taskLogs[0]?.status || 'draft';
                      const sc = statusConfig[latestStatus];
                      return (
                        <tr key={task.id} className="border-b border-border/50 hover:bg-muted/30 transition-colors">
                          <td className="px-4 py-3">
                            <div className="font-medium text-xs truncate max-w-44">{task.title}</div>
                            <div className="text-[10px] text-muted-foreground">{task.project.name}</div>
                          </td>
                          {days.map((d, i) => (
                            <td key={i} className="px-3 py-3 text-center">
                              {(() => {
                                const log = taskLogs.find(l => l.date.startsWith(d.iso));
                                return d.hours > 0 ? (
                                  <div
                                    className={cn(
                                      'inline-flex items-center justify-center w-12 h-8 rounded-lg text-sm font-medium transition-all',
                                      d.hours > 8 ? 'bg-red-500/10 text-red-600' : 'bg-indigo-500/10 text-indigo-600',
                                      log?.status === 'draft' && 'cursor-pointer hover:ring-2 hover:ring-primary/30',
                                    )}
                                    onClick={() => {
                                      if (log?.status === 'draft') {
                                        setEditLog({ id: log.id, hours: log.hours, notes: log.notes || '' });
                                      }
                                    }}
                                    title={log?.status === 'draft' ? 'Click to edit' : undefined}
                                  >
                                    {d.hours}h
                                  </div>
                                ) : (
                                  <div className="inline-flex items-center justify-center w-12 h-8 rounded-lg text-muted-foreground/30 text-xs border border-dashed border-border">—</div>
                                );
                              })()}
                            </td>
                          ))}
                          <td className="px-4 py-3 text-center">
                            <span className="text-sm font-semibold">{total.toFixed(1)}h</span>
                          </td>
                          <td className="px-4 py-3 text-center">
                            <Badge className={cn('text-[10px] border-0 capitalize', sc.bg, sc.color)}>{sc.label}</Badge>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              <div className="px-5 py-4 border-t border-border flex items-center justify-between">
                <div className="text-xs text-muted-foreground flex items-center gap-1">
                  <AlertCircle className="w-3 h-3 text-amber-500" />
                  {pendingCount} entries pending manager approval
                </div>
                <div className="flex items-center gap-2">
                  <Button size="sm" onClick={submitWeek} disabled={submitLoading}
                    className="h-7 text-xs text-white" style={{ background: '#6366f1' }}>
                    {submitLoading
                      ? <><Loader2 className="w-3 h-3 mr-1 animate-spin" />Submitting...</>
                      : <><Check className="w-3.5 h-3.5 mr-1" /> Submit Week</>}
                  </Button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {editLog && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4">
          <div className="bg-card border border-border rounded-2xl p-6 w-full max-w-sm shadow-2xl">
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-semibold">Edit Effort Entry</h2>
              <button onClick={() => setEditLog(null)} className="text-muted-foreground hover:text-foreground">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleEditLog} className="space-y-3">
              <div>
                <label className="text-sm text-muted-foreground block mb-1.5">Hours *</label>
                <input
                  type="number"
                  value={editLog.hours}
                  onChange={e => setEditLog(p => p ? { ...p, hours: Number(e.target.value) } : null)}
                  className="w-full p-2.5 text-sm border border-border rounded-xl bg-background focus:outline-none focus:ring-2 focus:ring-primary/30"
                  min="0.1" max="24" step="0.5" required
                />
              </div>
              <div>
                <label className="text-sm text-muted-foreground block mb-1.5">Notes</label>
                <textarea
                  value={editLog.notes}
                  onChange={e => setEditLog(p => p ? { ...p, notes: e.target.value } : null)}
                  className="w-full p-2.5 text-sm border border-border rounded-xl bg-background resize-none focus:outline-none focus:ring-2 focus:ring-primary/30"
                  rows={2}
                  placeholder="What did you work on?"
                />
              </div>
              <div className="flex gap-2 pt-1">
                <Button type="button" variant="outline" size="sm"
                  className="flex-1 text-red-500 border-red-500/30 hover:bg-red-500/10"
                  onClick={() => { setDeleteLogId(editLog.id); setEditLog(null); }}>
                  Delete Entry
                </Button>
                <Button type="submit" size="sm" disabled={editLogLoading}
                  className="flex-1 text-white" style={{ background: 'linear-gradient(135deg, #6366f1, #8b5cf6)' }}>
                  {editLogLoading ? 'Saving…' : 'Save'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {deleteLogId && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4">
          <div className="bg-card border border-border rounded-2xl p-6 w-full max-w-sm shadow-2xl">
            <h2 className="font-semibold mb-2">Delete Entry</h2>
            <p className="text-sm text-muted-foreground mb-5">Remove this draft effort entry? This cannot be undone.</p>
            <div className="flex gap-3">
              <Button variant="outline" className="flex-1" onClick={() => setDeleteLogId(null)}>Cancel</Button>
              <Button className="flex-1 bg-red-500 hover:bg-red-600 text-white" disabled={deleteLogLoading}
                onClick={handleDeleteLog}>
                {deleteLogLoading ? 'Deleting…' : 'Delete'}
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Submit Week validation modal */}
      {showSubmitModal && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4">
          <div className="bg-card border border-border rounded-2xl p-6 w-full max-w-sm shadow-2xl">
            <div className="flex items-center gap-3 mb-4">
              <div className={cn('w-10 h-10 rounded-full flex items-center justify-center flex-shrink-0',
                showSubmitModal === 'already_submitted' ? 'bg-blue-500/10' : 'bg-amber-500/10')}>
                <AlertCircle className={cn('w-5 h-5',
                  showSubmitModal === 'already_submitted' ? 'text-blue-500' : 'text-amber-500')} />
              </div>
              <div>
                <h2 className="font-semibold">
                  {showSubmitModal === 'already_submitted' ? 'Already Submitted' : 'Nothing to Submit'}
                </h2>
                <p className="text-xs text-muted-foreground mt-0.5">
                  {showSubmitModal === 'already_submitted'
                    ? 'Week is awaiting manager approval'
                    : 'No draft entries found this week'}
                </p>
              </div>
            </div>
            <p className="text-sm text-muted-foreground mb-5">
              {showSubmitModal === 'already_submitted'
                ? 'All your entries for this week have already been submitted and are waiting for your manager to approve them.'
                : 'You have no draft effort entries logged for this week. Use the Quick Log form on the left to record your hours before submitting.'}
            </p>
            <Button className="w-full text-white" style={{ background: 'linear-gradient(135deg, #6366f1, #8b5cf6)' }}
              onClick={() => setShowSubmitModal(null)}>
              Got it
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
