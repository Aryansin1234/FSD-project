'use client';

import { useState, useEffect, useCallback } from 'react';
import {
  BarChart3, Clock, CheckCircle2, Circle, AlertCircle, XCircle,
  Download, RefreshCw, ChevronRight
} from 'lucide-react';
import { Topbar } from '@/components/layout/Topbar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import Link from 'next/link';

interface Task {
  id: string;
  title: string;
  status: string;
  priority: string;
  deadline?: string | null;
  assignedTo?: { firstName: string; lastName: string } | null;
  project: { name: string };
  createdAt: string;
}

interface ReportSummary {
  counts: Record<string, number>;
  overdue: Task[];
}

const statusConfig: Record<string, { label: string; icon: React.ComponentType<{ className?: string }>; color: string; bg: string }> = {
  todo: { label: 'Pending', icon: Circle, color: 'text-muted-foreground', bg: 'bg-muted/60' },
  in_progress: { label: 'Open / In Progress', icon: Clock, color: 'text-blue-600', bg: 'bg-blue-500/10' },
  review: { label: 'In Review', icon: AlertCircle, color: 'text-amber-600', bg: 'bg-amber-500/10' },
  completed: { label: 'Closed / Completed', icon: CheckCircle2, color: 'text-emerald-600', bg: 'bg-emerald-500/10' },
  cancelled: { label: 'Cancelled', icon: XCircle, color: 'text-red-500', bg: 'bg-red-500/10' },
};

const priorityColor: Record<string, string> = {
  critical: 'text-red-500',
  high: 'text-orange-500',
  medium: 'text-amber-500',
  low: 'text-blue-400',
};

type Tab = 'pending' | 'open' | 'closed' | 'overdue';

export default function ReportsPage() {
  const [activeTab, setActiveTab] = useState<Tab>('open');
  const [tasks, setTasks] = useState<Task[]>([]);
  const [summary, setSummary] = useState<ReportSummary | null>(null);
  const [loading, setLoading] = useState(true);

  const fetchSummary = useCallback(async () => {
    const res = await fetch('/api/tasks/reports');
    if (res.ok) setSummary(await res.json());
  }, []);

  const fetchTasks = useCallback(async (tab: Tab) => {
    setLoading(true);
    try {
      let statusParam = '';
      if (tab === 'pending') statusParam = 'todo';
      else if (tab === 'open') statusParam = 'in_progress';
      else if (tab === 'closed') statusParam = 'completed';
      else if (tab === 'overdue') statusParam = '';

      const params = new URLSearchParams();
      if (statusParam) params.set('status', statusParam);
      const res = await fetch(`/api/tasks?${params}`);
      if (res.ok) {
        let data: Task[] = await res.json();
        if (tab === 'overdue') {
          const now = new Date().toISOString();
          data = data.filter(t => t.deadline && t.deadline < now && t.status !== 'completed' && t.status !== 'cancelled');
        }
        setTasks(Array.isArray(data) ? data : []);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetchSummary(); }, [fetchSummary]);
  useEffect(() => { fetchTasks(activeTab); }, [activeTab, fetchTasks]);

  const handleTabChange = (tab: Tab) => {
    setActiveTab(tab);
  };

  const exportCSV = () => {
    const headers = ['Title', 'Project', 'Status', 'Priority', 'Assignee', 'Deadline'];
    const rows = tasks.map(t => [
      t.title,
      t.project.name,
      t.status,
      t.priority,
      t.assignedTo ? `${t.assignedTo.firstName} ${t.assignedTo.lastName}` : 'Unassigned',
      t.deadline ? new Date(t.deadline).toLocaleDateString() : '',
    ]);
    const csv = [headers, ...rows].map(r => r.map(c => `"${c}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `tasks-${activeTab}-${new Date().toISOString().split('T')[0]}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const getCount = (status: string) => summary?.counts[status] ?? 0;

  const totalOpen = getCount('todo') + getCount('in_progress') + getCount('review');
  const totalClosed = getCount('completed') + getCount('cancelled');
  const overdueCount = summary?.overdue.length ?? 0;

  const tabs: { key: Tab; label: string; count: number; color: string }[] = [
    { key: 'pending', label: 'Pending', count: getCount('todo'), color: 'text-muted-foreground' },
    { key: 'open', label: 'Open', count: totalOpen, color: 'text-blue-600' },
    { key: 'closed', label: 'Closed', count: totalClosed, color: 'text-emerald-600' },
    { key: 'overdue', label: 'Overdue', count: overdueCount, color: 'text-red-500' },
  ];

  return (
    <div>
      <Topbar title="Reports" />
      <div className="p-6 space-y-6">
        {/* Summary cards */}
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
          {[
            { label: 'Pending (Todo)', value: getCount('todo'), color: 'text-muted-foreground', bg: 'bg-muted/40' },
            { label: 'In Progress', value: getCount('in_progress'), color: 'text-blue-500', bg: 'bg-blue-500/10' },
            { label: 'In Review', value: getCount('review'), color: 'text-amber-500', bg: 'bg-amber-500/10' },
            { label: 'Completed', value: getCount('completed'), color: 'text-emerald-500', bg: 'bg-emerald-500/10' },
            { label: 'Overdue', value: overdueCount, color: 'text-red-500', bg: 'bg-red-500/10' },
          ].map(s => (
            <div key={s.label} className={cn('border border-border rounded-2xl p-4', s.bg)}>
              <div className={cn('text-2xl font-bold mb-1', s.color)}>{s.value}</div>
              <div className="text-xs text-muted-foreground">{s.label}</div>
            </div>
          ))}
        </div>

        {/* Tabs + Table */}
        <div className="bg-card border border-border rounded-2xl overflow-hidden">
          <div className="border-b border-border px-5 py-3 flex items-center justify-between">
            <div className="flex items-center gap-1">
              {tabs.map(tab => (
                <button key={tab.key} onClick={() => handleTabChange(tab.key)}
                  className={cn(
                    'px-3 py-1.5 rounded-lg text-sm font-medium transition-colors flex items-center gap-1.5',
                    activeTab === tab.key
                      ? 'bg-indigo-500/15 text-indigo-600'
                      : 'text-muted-foreground hover:text-foreground hover:bg-muted/50'
                  )}>
                  {tab.label}
                  <span className={cn(
                    'text-[10px] px-1.5 py-0.5 rounded-full font-semibold',
                    activeTab === tab.key ? 'bg-indigo-500/20 text-indigo-600' : 'bg-muted text-muted-foreground'
                  )}>
                    {tab.count}
                  </span>
                </button>
              ))}
            </div>
            <div className="flex items-center gap-2">
              <Button variant="ghost" size="sm" className="h-7 text-xs gap-1"
                onClick={() => fetchTasks(activeTab)}>
                <RefreshCw className="w-3 h-3" /> Refresh
              </Button>
              <Button size="sm" onClick={exportCSV} className="h-7 text-xs gap-1 text-white"
                style={{ background: '#6366f1' }}>
                <Download className="w-3 h-3" /> Export CSV
              </Button>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-muted/30 border-b border-border">
                  <th className="px-4 py-3 text-left text-xs font-medium text-muted-foreground">Task</th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-muted-foreground">Project</th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-muted-foreground">Status</th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-muted-foreground">Priority</th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-muted-foreground">Assignee</th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-muted-foreground">Deadline</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr><td colSpan={6} className="px-4 py-10 text-center text-muted-foreground">Loading...</td></tr>
                ) : tasks.length === 0 ? (
                  <tr><td colSpan={6} className="px-4 py-10 text-center text-muted-foreground">No tasks found</td></tr>
                ) : tasks.map(task => {
                  const sc = statusConfig[task.status] || statusConfig.todo;
                  const StatusIcon = sc.icon;
                  const isOverdue = task.deadline && new Date(task.deadline) < new Date() && task.status !== 'completed';
                  return (
                    <tr key={task.id} className="border-b border-border/50 hover:bg-muted/30 transition-colors">
                      <td className="px-4 py-3">
                        <div className="font-medium text-sm max-w-56 truncate">{task.title}</div>
                      </td>
                      <td className="px-4 py-3 text-xs text-muted-foreground">{task.project.name}</td>
                      <td className="px-4 py-3">
                        <div className={cn('inline-flex items-center gap-1 text-xs rounded-full px-2 py-0.5', sc.bg, sc.color)}>
                          <StatusIcon className="w-3 h-3" />
                          {sc.label}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <span className={cn('text-xs font-medium capitalize', priorityColor[task.priority] || 'text-muted-foreground')}>
                          {task.priority}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-xs text-muted-foreground">
                        {task.assignedTo
                          ? `${task.assignedTo.firstName} ${task.assignedTo.lastName}`
                          : <span className="text-muted-foreground/50">Unassigned</span>}
                      </td>
                      <td className="px-4 py-3">
                        {task.deadline ? (
                          <span className={cn('text-xs', isOverdue ? 'text-red-500 font-medium' : 'text-muted-foreground')}>
                            {new Date(task.deadline).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
                            {isOverdue && ' ⚠'}
                          </span>
                        ) : (
                          <span className="text-muted-foreground/40 text-xs">—</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {!loading && tasks.length > 0 && (
            <div className="px-5 py-3 border-t border-border flex items-center justify-between">
              <span className="text-xs text-muted-foreground">{tasks.length} task{tasks.length !== 1 ? 's' : ''}</span>
              <Link href="/tasks">
                <Button variant="ghost" size="sm" className="h-7 text-xs gap-1">
                  View in Kanban <ChevronRight className="w-3 h-3" />
                </Button>
              </Link>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
