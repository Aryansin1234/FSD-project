'use client';

import { useState, useEffect, useCallback } from 'react';
import {
  Plus, Search, Filter, Calendar, ChevronDown, X, Loader2,
  CheckCircle2, Circle
} from 'lucide-react';
import {
  DndContext, DragOverlay, useDraggable, useDroppable,
  type DragEndEvent, type DragStartEvent, PointerSensor, useSensor, useSensors
} from '@dnd-kit/core';
import { Topbar } from '@/components/layout/Topbar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

type TaskStatus = 'open' | 'assigned' | 'in_progress' | 'review' | 'completed' | 'cancelled';
type TaskPriority = 'critical' | 'high' | 'medium' | 'low';

interface Task {
  id: string;
  title: string;
  status: TaskStatus;
  priority: TaskPriority;
  deadline?: string | null;
  estimatedHours?: number | null;
  tags: string[];
  project: { id: string; name: string };
  assignedTo?: { id: string; firstName: string; lastName: string } | null;
  requiredSkills: { skill: { id: string; name: string } }[];
  effortLogs: { hours: number }[];
}

interface User { id: string; firstName: string; lastName: string; role: string; }
interface Project { id: string; name: string; }
interface Skill { id: string; name: string; }

const COLUMNS: { id: TaskStatus; label: string; color: string }[] = [
  { id: 'open', label: 'Open', color: 'text-muted-foreground' },
  { id: 'assigned', label: 'Assigned', color: 'text-blue-500' },
  { id: 'in_progress', label: 'In Progress', color: 'text-indigo-500' },
  { id: 'review', label: 'Review', color: 'text-amber-500' },
  { id: 'completed', label: 'Done', color: 'text-emerald-500' },
];

const priorityConfig: Record<TaskPriority, { color: string; bg: string; dot: string }> = {
  critical: { color: 'text-red-600', bg: 'bg-red-500/10', dot: 'bg-red-500' },
  high: { color: 'text-orange-600', bg: 'bg-orange-500/10', dot: 'bg-orange-500' },
  medium: { color: 'text-amber-600', bg: 'bg-amber-500/10', dot: 'bg-amber-500' },
  low: { color: 'text-blue-600', bg: 'bg-blue-500/10', dot: 'bg-blue-500' },
};

function TaskCard({ task, isDragging, onAssign, isManager }: {
  task: Task; isDragging?: boolean; onAssign?: (task: Task) => void; isManager?: boolean;
}) {
  const pc = priorityConfig[task.priority];
  const loggedHours = task.effortLogs.reduce((s, l) => s + l.hours, 0);
  const progress = task.estimatedHours && task.estimatedHours > 0 ? (loggedHours / task.estimatedHours) * 100 : 0;

  return (
    <div className={cn(
      'bg-card border border-border rounded-xl p-3 cursor-grab select-none transition-all',
      isDragging ? 'shadow-2xl rotate-1 opacity-90 scale-105' : 'hover:border-indigo-500/30 hover:shadow-md'
    )}>
      <div className="flex items-center gap-1.5 mb-2">
        <div className={cn('w-1.5 h-1.5 rounded-full', pc.dot)} />
        <Badge className={cn('text-[9px] px-1.5 py-0 capitalize border-0', pc.bg, pc.color)}>{task.priority}</Badge>
        {task.tags.slice(0, 1).map(t => (
          <Badge key={t} variant="secondary" className="text-[9px] px-1.5 py-0">{t}</Badge>
        ))}
      </div>
      <div className="text-sm font-medium mb-2 line-clamp-2 leading-snug">{task.title}</div>
      <div className="text-xs text-muted-foreground mb-2">{task.project.name}</div>
      {task.requiredSkills.length > 0 && (
        <div className="flex items-center gap-1 mb-2 flex-wrap">
          {task.requiredSkills.slice(0, 2).map(s => (
            <span key={s.skill.id} className="inline-flex items-center px-1.5 py-0.5 rounded-md text-[9px] bg-indigo-500/10 text-indigo-600">
              {s.skill.name}
            </span>
          ))}
        </div>
      )}
      {progress > 0 && (
        <div className="mb-2">
          <div className="flex justify-between text-[10px] text-muted-foreground mb-1">
            <span>{loggedHours}h logged</span>
            <span>{task.estimatedHours}h est.</span>
          </div>
          <div className="h-1 rounded-full bg-muted">
            <div className="h-full rounded-full bg-indigo-500" style={{ width: `${Math.min(progress, 100)}%` }} />
          </div>
        </div>
      )}
      <div className="flex items-center gap-2 mt-1">
        {task.assignedTo ? (
          <div className="flex items-center gap-1">
            <div className="w-5 h-5 rounded-full bg-indigo-500/20 flex items-center justify-center text-[9px] font-bold text-indigo-600">
              {task.assignedTo.firstName[0]}{task.assignedTo.lastName[0]}
            </div>
            <span className="text-[10px] text-muted-foreground">{task.assignedTo.firstName}</span>
          </div>
        ) : isManager && onAssign ? (
          <button onClick={(e) => { e.stopPropagation(); onAssign(task); }}
            className="text-[10px] text-indigo-500 hover:text-indigo-600 flex items-center gap-0.5">
            <Plus className="w-3 h-3" /> Assign
          </button>
        ) : null}
        {task.deadline && (
          <div className="flex items-center gap-1 ml-auto text-[10px] text-muted-foreground">
            <Calendar className="w-3 h-3" />
            {new Date(task.deadline).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
          </div>
        )}
      </div>
    </div>
  );
}

function DraggableCard({ task, onAssign, isManager }: { task: Task; onAssign?: (task: Task) => void; isManager?: boolean }) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({ id: task.id });
  return (
    <div ref={setNodeRef} {...attributes} {...listeners}>
      <TaskCard task={task} isDragging={isDragging} onAssign={onAssign} isManager={isManager} />
    </div>
  );
}

function KanbanColumn({ column, tasks, onAssign, isManager }: {
  column: typeof COLUMNS[0]; tasks: Task[]; onAssign?: (task: Task) => void; isManager?: boolean;
}) {
  const { isOver, setNodeRef } = useDroppable({ id: column.id });
  return (
    <div ref={setNodeRef} className={cn(
      'flex flex-col min-h-96 rounded-2xl border transition-all',
      isOver ? 'border-indigo-500/40 bg-indigo-500/5' : 'border-border bg-muted/20'
    )} style={{ minWidth: 240 }}>
      <div className="px-3 py-3 flex items-center gap-2 border-b border-border">
        <span className={cn('text-sm font-semibold', column.color)}>{column.label}</span>
        <span className="ml-auto text-xs text-muted-foreground bg-muted rounded-full px-2 py-0.5">{tasks.length}</span>
      </div>
      <div className="flex-1 p-2 space-y-2 overflow-y-auto">
        {tasks.map(t => <DraggableCard key={t.id} task={t} onAssign={onAssign} isManager={isManager} />)}
        {tasks.length === 0 && (
          <div className="flex items-center justify-center h-20 text-xs text-muted-foreground/50">Drop here</div>
        )}
      </div>
    </div>
  );
}

export default function TasksPage() {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [users, setUsers] = useState<User[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [skills, setSkills] = useState<Skill[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTask, setActiveTask] = useState<Task | null>(null);
  const [search, setSearch] = useState('');
  const [view, setView] = useState<'kanban' | 'list'>('kanban');
  const [showCreate, setShowCreate] = useState(false);
  const [assignDialog, setAssignDialog] = useState<Task | null>(null);
  const [createLoading, setCreateLoading] = useState(false);
  const [newTask, setNewTask] = useState({
    title: '', description: '', projectId: '', priority: 'medium', deadline: '',
    estimatedHours: '', assignedToId: '', skillIds: [] as string[],
  });

  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 8 } }));
  const isManager = currentUser && ['manager', 'admin', 'executive'].includes(currentUser.role);

  const fetchAll = useCallback(async () => {
    setLoading(true);
    try {
      const [tasksRes, meRes] = await Promise.all([
        fetch('/api/tasks'),
        fetch('/api/auth/me'),
      ]);
      const [tasksData, meData] = await Promise.all([tasksRes.json(), meRes.json()]);
      setTasks(Array.isArray(tasksData) ? tasksData : []);
      setCurrentUser(meData);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetchAll(); }, [fetchAll]);

  useEffect(() => {
    // Fetch users and projects for forms (manager only)
    Promise.all([
      fetch('/api/users').then(r => r.json()),
      fetch('/api/projects').then(r => r.json()).catch(() => []),
      fetch('/api/skills').then(r => r.json()).catch(() => []),
    ]).then(([u, p, s]) => {
      setUsers(Array.isArray(u) ? u : []);
      setProjects(Array.isArray(p) ? p : []);
      setSkills(Array.isArray(s) ? s : []);
    });
  }, []);

  const handleDragStart = (event: DragStartEvent) => {
    setActiveTask(tasks.find(t => t.id === event.active.id) || null);
  };

  const handleDragEnd = async (event: DragEndEvent) => {
    setActiveTask(null);
    const { active, over } = event;
    if (!over) return;
    const taskId = active.id as string;
    const newStatus = over.id as TaskStatus;
    if (!COLUMNS.find(c => c.id === newStatus)) return;

    setTasks(prev => prev.map(t => t.id === taskId ? { ...t, status: newStatus } : t));
    await fetch(`/api/tasks/${taskId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: newStatus }),
    });
  };

  const handleCreateTask = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreateLoading(true);
    try {
      // Use first project if none selected and we have projects
      const projectId = newTask.projectId || projects[0]?.id;
      if (!projectId) {
        alert('No projects available. Please create a project first.');
        return;
      }
      const res = await fetch('/api/tasks', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...newTask,
          projectId,
          requiredSkills: newTask.skillIds.map(id => ({ skillId: id })),
        }),
      });
      if (res.ok) {
        setShowCreate(false);
        setNewTask({ title: '', description: '', projectId: '', priority: 'medium', deadline: '', estimatedHours: '', assignedToId: '', skillIds: [] });
        await fetchAll();
      }
    } finally {
      setCreateLoading(false);
    }
  };

  const handleAssign = async (userId: string) => {
    if (!assignDialog) return;
    await fetch(`/api/tasks/${assignDialog.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ assignedToId: userId }),
    });
    setAssignDialog(null);
    await fetchAll();
  };

  const filtered = tasks.filter(t =>
    t.title.toLowerCase().includes(search.toLowerCase()) ||
    t.project.name.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div>
      <Topbar title="Tasks" />
      <div className="p-6 space-y-4">
        {/* Toolbar */}
        <div className="flex items-center gap-3 flex-wrap">
          <div className="relative flex-1 min-w-48">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <input value={search} onChange={e => setSearch(e.target.value)}
              className="w-full pl-9 pr-4 py-2 text-sm bg-card border border-border rounded-xl focus:outline-none focus:ring-2 focus:ring-primary/30"
              placeholder="Search tasks..." />
          </div>
          <div className="flex items-center rounded-xl border border-border overflow-hidden">
            {(['kanban', 'list'] as const).map(v => (
              <button key={v} onClick={() => setView(v)}
                className={cn('px-3 py-1.5 text-xs font-medium transition-all capitalize', view === v ? 'bg-primary text-primary-foreground' : 'hover:bg-muted')}>
                {v}
              </button>
            ))}
          </div>
          {isManager && (
            <Button size="sm" onClick={() => setShowCreate(true)}
              style={{ background: 'linear-gradient(135deg, #6366f1, #8b5cf6)' }} className="text-white gap-1.5">
              <Plus className="w-4 h-4" /> New Task
            </Button>
          )}
        </div>

        {/* Stats */}
        <div className="flex items-center gap-4 flex-wrap">
          {COLUMNS.map(col => (
            <div key={col.id} className="flex items-center gap-1.5 text-sm">
              <span className={cn('font-semibold', col.color)}>{filtered.filter(t => t.status === col.id).length}</span>
              <span className="text-muted-foreground">{col.label}</span>
            </div>
          ))}
        </div>

        {loading ? (
          <div className="flex items-center justify-center py-20 text-muted-foreground">
            <Loader2 className="w-5 h-5 animate-spin mr-2" /> Loading tasks...
          </div>
        ) : view === 'kanban' ? (
          <DndContext sensors={sensors} onDragStart={handleDragStart} onDragEnd={handleDragEnd}>
            <div className="flex gap-4 overflow-x-auto pb-4">
              {COLUMNS.map(col => (
                <div key={col.id} className="flex-shrink-0 w-60">
                  <KanbanColumn column={col}
                    tasks={filtered.filter(t => t.status === col.id)}
                    onAssign={setAssignDialog}
                    isManager={!!isManager} />
                </div>
              ))}
            </div>
            <DragOverlay>
              {activeTask && <TaskCard task={activeTask} isDragging />}
            </DragOverlay>
          </DndContext>
        ) : (
          <div className="bg-card border border-border rounded-2xl overflow-hidden">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border bg-muted/30">
                  {['Task', 'Project', 'Priority', 'Status', 'Assigned', 'Deadline'].map(h => (
                    <th key={h} className="px-4 py-3 text-left text-xs font-semibold text-muted-foreground">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {filtered.map(task => {
                  const pc = priorityConfig[task.priority];
                  return (
                    <tr key={task.id} className="border-b border-border/50 hover:bg-muted/30 transition-colors">
                      <td className="px-4 py-3 font-medium max-w-48 truncate">{task.title}</td>
                      <td className="px-4 py-3 text-muted-foreground text-xs">{task.project.name}</td>
                      <td className="px-4 py-3">
                        <Badge className={cn('text-xs border-0 capitalize', pc.bg, pc.color)}>{task.priority}</Badge>
                      </td>
                      <td className="px-4 py-3 text-xs text-muted-foreground capitalize">{task.status.replace('_', ' ')}</td>
                      <td className="px-4 py-3 text-xs text-muted-foreground">
                        {task.assignedTo ? `${task.assignedTo.firstName} ${task.assignedTo.lastName}` : '—'}
                      </td>
                      <td className="px-4 py-3 text-xs text-muted-foreground">
                        {task.deadline ? new Date(task.deadline).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) : '—'}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Create Task Dialog */}
      {showCreate && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4">
          <div className="bg-card border border-border rounded-2xl p-6 w-full max-w-lg shadow-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-semibold text-lg">Create New Task</h2>
              <button onClick={() => setShowCreate(false)} className="text-muted-foreground hover:text-foreground">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleCreateTask} className="space-y-4">
              <div>
                <label className="text-sm text-muted-foreground block mb-1">Title *</label>
                <input value={newTask.title} onChange={e => setNewTask(p => ({ ...p, title: e.target.value }))}
                  className="w-full p-2.5 text-sm border border-border rounded-xl bg-background focus:outline-none focus:ring-2 focus:ring-primary/30"
                  placeholder="Task title" required />
              </div>
              <div>
                <label className="text-sm text-muted-foreground block mb-1">Description</label>
                <textarea value={newTask.description} onChange={e => setNewTask(p => ({ ...p, description: e.target.value }))}
                  className="w-full p-2.5 text-sm border border-border rounded-xl bg-background resize-none focus:outline-none focus:ring-2 focus:ring-primary/30"
                  rows={2} placeholder="What needs to be done?" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-sm text-muted-foreground block mb-1">Project *</label>
                  <select value={newTask.projectId} onChange={e => setNewTask(p => ({ ...p, projectId: e.target.value }))}
                    className="w-full p-2.5 text-sm border border-border rounded-xl bg-background focus:outline-none" required>
                    <option value="">Select project...</option>
                    {projects.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
                  </select>
                </div>
                <div>
                  <label className="text-sm text-muted-foreground block mb-1">Priority</label>
                  <select value={newTask.priority} onChange={e => setNewTask(p => ({ ...p, priority: e.target.value }))}
                    className="w-full p-2.5 text-sm border border-border rounded-xl bg-background focus:outline-none">
                    {['critical', 'high', 'medium', 'low'].map(v => <option key={v} value={v}>{v}</option>)}
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-sm text-muted-foreground block mb-1">Deadline</label>
                  <input type="date" value={newTask.deadline} onChange={e => setNewTask(p => ({ ...p, deadline: e.target.value }))}
                    className="w-full p-2.5 text-sm border border-border rounded-xl bg-background focus:outline-none" />
                </div>
                <div>
                  <label className="text-sm text-muted-foreground block mb-1">Est. Hours</label>
                  <input type="number" value={newTask.estimatedHours} onChange={e => setNewTask(p => ({ ...p, estimatedHours: e.target.value }))}
                    className="w-full p-2.5 text-sm border border-border rounded-xl bg-background focus:outline-none"
                    placeholder="0" min="0" step="0.5" />
                </div>
              </div>
              <div>
                <label className="text-sm text-muted-foreground block mb-1">Assign To</label>
                <select value={newTask.assignedToId} onChange={e => setNewTask(p => ({ ...p, assignedToId: e.target.value }))}
                  className="w-full p-2.5 text-sm border border-border rounded-xl bg-background focus:outline-none">
                  <option value="">Unassigned (open)</option>
                  {users.map(u => <option key={u.id} value={u.id}>{u.firstName} {u.lastName} ({u.role})</option>)}
                </select>
              </div>
              {skills.length > 0 && (
                <div>
                  <label className="text-sm text-muted-foreground block mb-1">Required Skills</label>
                  <div className="flex flex-wrap gap-1.5 max-h-28 overflow-y-auto p-2 border border-border rounded-xl">
                    {skills.slice(0, 20).map(s => (
                      <button key={s.id} type="button"
                        onClick={() => setNewTask(p => ({
                          ...p,
                          skillIds: p.skillIds.includes(s.id) ? p.skillIds.filter(i => i !== s.id) : [...p.skillIds, s.id],
                        }))}
                        className={cn(
                          'px-2 py-1 text-xs rounded-lg border transition-all',
                          newTask.skillIds.includes(s.id)
                            ? 'bg-indigo-500/10 border-indigo-500/30 text-indigo-600'
                            : 'border-border hover:border-indigo-500/20 text-muted-foreground'
                        )}>
                        {s.name}
                      </button>
                    ))}
                  </div>
                </div>
              )}
              <div className="flex gap-3 pt-2">
                <Button type="button" variant="outline" className="flex-1" onClick={() => setShowCreate(false)}>Cancel</Button>
                <Button type="submit" disabled={createLoading} className="flex-1 text-white"
                  style={{ background: 'linear-gradient(135deg, #6366f1, #8b5cf6)' }}>
                  {createLoading ? <><Loader2 className="w-4 h-4 mr-2 animate-spin" />Creating...</> : 'Create Task'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Assign Dialog */}
      {assignDialog && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4">
          <div className="bg-card border border-border rounded-2xl p-6 w-full max-w-sm shadow-2xl">
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-semibold">Assign Task</h2>
              <button onClick={() => setAssignDialog(null)} className="text-muted-foreground hover:text-foreground">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="text-sm text-muted-foreground mb-4 font-medium line-clamp-2">{assignDialog.title}</div>
            <div className="space-y-2 max-h-64 overflow-y-auto">
              {users.filter(u => u.role === 'employee').map(u => (
                <button key={u.id} onClick={() => handleAssign(u.id)}
                  className="w-full flex items-center gap-3 p-3 rounded-xl border border-border hover:border-indigo-500/30 hover:bg-indigo-500/5 transition-all text-left">
                  <div className="w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold text-white flex-shrink-0"
                    style={{ background: 'linear-gradient(135deg, #6366f1, #8b5cf6)' }}>
                    {u.firstName[0]}{u.lastName[0]}
                  </div>
                  <div className="text-sm font-medium">{u.firstName} {u.lastName}</div>
                </button>
              ))}
            </div>
            <Button variant="outline" className="w-full mt-3 text-xs" onClick={() => setAssignDialog(null)}>Cancel</Button>
          </div>
        </div>
      )}
    </div>
  );
}
