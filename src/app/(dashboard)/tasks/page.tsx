'use client';

import { useState, useEffect, useCallback } from 'react';
import { useSimRefresh } from '@/hooks/useSimRefresh';
import {
  Plus, Search, Calendar, X, Loader2,
  CheckCircle2, Pencil, Trash2, AlertTriangle, Clock
} from 'lucide-react';
import {
  DndContext, DragOverlay, useDraggable, useDroppable,
  type DragEndEvent, type DragStartEvent, PointerSensor, useSensor, useSensors
} from '@dnd-kit/core';
import { Topbar } from '@/components/layout/Topbar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { AppSelect } from '@/components/ui/app-select';
import { cn } from '@/lib/utils';

type TaskStatus = 'open' | 'assigned' | 'in_progress' | 'review' | 'completed' | 'cancelled';
type TaskPriority = 'critical' | 'high' | 'medium' | 'low';

interface Task {
  id: string;
  title: string;
  status: TaskStatus;
  priority: TaskPriority;
  startDate?: string | null;
  deadline?: string | null;
  estimatedHours?: number | null;
  description?: string | null;
  tags: string[];
  project: { id: string; name: string };
  assignedTo?: { id: string; firstName: string; lastName: string } | null;
  createdBy:   { id: string; firstName: string; lastName: string };
  requiredSkills: { skill: { id: string; name: string } }[];
  effortLogs: { hours: number }[];
  createdById: string;
}

interface User { id: string; firstName: string; lastName: string; role: string; }
interface Project { id: string; name: string; }
interface Skill { id: string; name: string; }
interface UserCapacity {
  committedHours: number; availableHours: number; weeklyCapacity: number;
  utilization: number; overAllocated: boolean; activeTasks: number;
  loggedHoursThisWeek: number;
}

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

const PRIORITY_OPTIONS = [
  { value: 'critical', label: 'Critical' },
  { value: 'high',     label: 'High' },
  { value: 'medium',   label: 'Medium' },
  { value: 'low',      label: 'Low' },
];

function TaskCard({ task, isDragging, onAssign, isManager, canEditDelete, onEdit, onDelete }: {
  task: Task;
  isDragging?: boolean;
  onAssign?: (task: Task) => void;
  isManager?: boolean;
  canEditDelete?: boolean;
  onEdit?: (task: Task) => void;
  onDelete?: (id: string) => void;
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
      <div className="flex items-center justify-between mt-2 pt-2 border-t border-border/40">
        {/* Assigned to */}
        <div className="flex items-center gap-1 min-w-0">
          {task.assignedTo ? (
            <>
              <div className="w-5 h-5 rounded-full bg-indigo-500/20 flex items-center justify-center text-[9px] font-bold text-indigo-600 flex-shrink-0">
                {task.assignedTo.firstName[0]}{task.assignedTo.lastName[0]}
              </div>
              <span className="text-[10px] text-muted-foreground truncate">{task.assignedTo.firstName} {task.assignedTo.lastName[0]}.</span>
            </>
          ) : isManager && onAssign ? (
            <button onClick={(e) => { e.stopPropagation(); onAssign(task); }}
              className="text-[10px] text-indigo-500 hover:text-indigo-600 flex items-center gap-0.5">
              <Plus className="w-3 h-3" /> Assign
            </button>
          ) : (
            <span className="text-[10px] text-muted-foreground/50 italic">Unassigned</span>
          )}
        </div>

        {/* Created by + deadline */}
        <div className="flex items-center gap-2 flex-shrink-0">
          <span className="text-[10px] text-muted-foreground/60">
            by {task.createdBy.firstName} {task.createdBy.lastName[0]}.
          </span>
          {task.deadline && (
            <div className="flex items-center gap-0.5 text-[10px] text-muted-foreground">
              <Calendar className="w-3 h-3" />
              {new Date(task.deadline).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
            </div>
          )}
        </div>
      </div>
      {canEditDelete && (
        <div className="flex items-center gap-1.5 mt-2 pt-2 border-t border-border/50">
          <button
            onClick={(e) => { e.stopPropagation(); onEdit?.(task); }}
            className="flex items-center gap-1 text-[10px] text-muted-foreground hover:text-indigo-500 transition-colors"
          >
            <Pencil className="w-3 h-3" /> Edit
          </button>
          <button
            onClick={(e) => { e.stopPropagation(); onDelete?.(task.id); }}
            className="flex items-center gap-1 text-[10px] text-muted-foreground hover:text-red-500 transition-colors ml-auto"
          >
            <Trash2 className="w-3 h-3" /> Delete
          </button>
        </div>
      )}
    </div>
  );
}

function DraggableCard({ task, onAssign, isManager, canEditDelete, onEdit, onDelete }: {
  task: Task;
  onAssign?: (task: Task) => void;
  isManager?: boolean;
  canEditDelete?: boolean;
  onEdit?: (task: Task) => void;
  onDelete?: (id: string) => void;
}) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({ id: task.id });
  return (
    <div ref={setNodeRef} {...attributes} {...listeners}>
      <TaskCard task={task} isDragging={isDragging} onAssign={onAssign} isManager={isManager}
        canEditDelete={canEditDelete} onEdit={onEdit} onDelete={onDelete} />
    </div>
  );
}

function KanbanColumn({ column, tasks, onAssign, isManager, onEdit, onDelete, canEditDelete }: {
  column: typeof COLUMNS[0];
  tasks: Task[];
  onAssign?: (task: Task) => void;
  isManager?: boolean;
  onEdit?: (task: Task) => void;
  onDelete?: (id: string) => void;
  canEditDelete?: (task: Task) => boolean;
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
        {tasks.map(t => (
          <DraggableCard key={t.id} task={t} onAssign={onAssign} isManager={isManager}
            canEditDelete={canEditDelete?.(t)} onEdit={onEdit} onDelete={onDelete} />
        ))}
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
  const [assignCapacity, setAssignCapacity] = useState<Record<string, UserCapacity>>({});
  const [capacityLoading, setCapacityLoading] = useState(false);
  const [createLoading, setCreateLoading] = useState(false);
  const [newTask, setNewTask] = useState({
    title: '', description: '', projectId: '', priority: 'medium', startDate: '', deadline: '',
    estimatedHours: '', assignedToId: '', skillIds: [] as string[],
  });

  const [editTask,      setEditTask]      = useState<Task | null>(null);
  const [editForm,      setEditForm]      = useState({ title: '', description: '', priority: 'medium', startDate: '', deadline: '', estimatedHours: '' });
  const [editLoading,   setEditLoading]   = useState(false);
  const [deleteTaskId,  setDeleteTaskId]  = useState<string | null>(null);
  const [deleteLoading, setDeleteLoading] = useState(false);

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
  useSimRefresh(fetchAll);

  useEffect(() => {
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
        setNewTask({ title: '', description: '', projectId: '', priority: 'medium', startDate: '', deadline: '', estimatedHours: '', assignedToId: '', skillIds: [] });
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
    setAssignCapacity({});
    await fetchAll();
  };

  // Load capacity for all employees when assign dialog opens
  const openAssignDialog = useCallback(async (task: Task) => {
    setAssignDialog(task);
    setCapacityLoading(true);
    try {
      const employees = users.filter(u => u.role === 'employee');
      const results = await Promise.all(
        employees.map(u => fetch(`/api/users/${u.id}/availability`).then(r => r.json()))
      );
      const map: Record<string, UserCapacity> = {};
      results.forEach((r, i) => { if (r.userId) map[r.userId] = r; });
      setAssignCapacity(map);
    } finally {
      setCapacityLoading(false);
    }
  }, [users]);

  const openEdit = (task: Task) => {
    setEditForm({
      title:          task.title,
      description:    task.description || '',
      priority:       task.priority,
      startDate:      task.startDate  ? task.startDate.split('T')[0]  : '',
      deadline:       task.deadline   ? task.deadline.split('T')[0]   : '',
      estimatedHours: task.estimatedHours ? String(task.estimatedHours) : '',
    });
    setEditTask(task);
  };

  const handleEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editTask) return;
    setEditLoading(true);
    try {
      const res = await fetch(`/api/tasks/${editTask.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(editForm),
      });
      if (res.ok) {
        setEditTask(null);
        await fetchAll();
      }
    } finally {
      setEditLoading(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTaskId) return;
    setDeleteLoading(true);
    try {
      await fetch(`/api/tasks/${deleteTaskId}`, { method: 'DELETE' });
      setDeleteTaskId(null);
      await fetchAll();
    } finally {
      setDeleteLoading(false);
    }
  };

  const canEditDelete = (task: Task) => task.createdById === currentUser?.id;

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
          {/* New Task button — available to everyone */}
          <Button size="sm" onClick={() => {
            if (currentUser && !isManager) {
              setNewTask(p => ({ ...p, assignedToId: currentUser.id }));
            }
            setShowCreate(true);
          }}
            style={{ background: 'linear-gradient(135deg, #6366f1, #8b5cf6)' }} className="text-white gap-1.5">
            <Plus className="w-4 h-4" /> New Task
          </Button>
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
                  <KanbanColumn
                    column={col}
                    tasks={filtered.filter(t => t.status === col.id)}
                    onAssign={openAssignDialog}
                    isManager={!!isManager}
                    onEdit={openEdit}
                    onDelete={(id) => setDeleteTaskId(id)}
                    canEditDelete={canEditDelete}
                  />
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
                  {['Task', 'Project', 'Priority', 'Status', 'Assigned To', 'Created By', 'Deadline', ''].map(h => (
                    <th key={h} className="px-4 py-3 text-left text-xs font-semibold text-muted-foreground">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {filtered.map(task => {
                  const pc = priorityConfig[task.priority];
                  const canEdit = task.createdById === currentUser?.id;
                  return (
                    <tr key={task.id} className="border-b border-border/50 hover:bg-muted/30 transition-colors">
                      <td className="px-4 py-3 font-medium max-w-40 truncate">{task.title}</td>
                      <td className="px-4 py-3 text-muted-foreground text-xs">{task.project.name}</td>
                      <td className="px-4 py-3">
                        <Badge className={cn('text-xs border-0 capitalize', pc.bg, pc.color)}>{task.priority}</Badge>
                      </td>
                      <td className="px-4 py-3 text-xs text-muted-foreground capitalize">{task.status.replace('_', ' ')}</td>
                      {/* Assigned To */}
                      <td className="px-4 py-3">
                        {task.assignedTo ? (
                          <div className="flex items-center gap-1.5">
                            <div className="w-5 h-5 rounded-full bg-indigo-500/20 flex items-center justify-center text-[9px] font-bold text-indigo-600 flex-shrink-0">
                              {task.assignedTo.firstName[0]}{task.assignedTo.lastName[0]}
                            </div>
                            <span className="text-xs text-foreground">{task.assignedTo.firstName} {task.assignedTo.lastName}</span>
                          </div>
                        ) : (
                          <span className="text-xs text-muted-foreground/50 italic">Unassigned</span>
                        )}
                      </td>
                      {/* Created By */}
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-1.5">
                          <div className="w-5 h-5 rounded-full bg-muted flex items-center justify-center text-[9px] font-bold text-muted-foreground flex-shrink-0">
                            {task.createdBy.firstName[0]}{task.createdBy.lastName[0]}
                          </div>
                          <span className="text-xs text-muted-foreground">{task.createdBy.firstName} {task.createdBy.lastName}</span>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-xs text-muted-foreground">
                        {task.deadline ? new Date(task.deadline).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) : '—'}
                      </td>
                      <td className="px-4 py-3">
                        {canEdit && (
                          <div className="flex items-center gap-1.5">
                            <button onClick={() => openEdit(task)} className="text-xs text-muted-foreground hover:text-indigo-500 transition-colors p-1">
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            <button onClick={() => setDeleteTaskId(task.id)} className="text-xs text-muted-foreground hover:text-red-500 transition-colors p-1">
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        )}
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
            <div className="flex items-center justify-between mb-1">
              <h2 className="font-semibold text-lg">Create New Task</h2>
              <button onClick={() => setShowCreate(false)} className="text-muted-foreground hover:text-foreground">
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Employee hint */}
            {!isManager && (
              <p className="text-xs text-muted-foreground mb-4 flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 flex-shrink-0" />
                This task will be assigned to you automatically.
              </p>
            )}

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
                  <AppSelect
                    value={newTask.projectId}
                    onChange={v => setNewTask(p => ({ ...p, projectId: v }))}
                    options={projects.map(p => ({ value: p.id, label: p.name }))}
                    placeholder="Select project..."
                    required
                  />
                </div>
                <div>
                  <label className="text-sm text-muted-foreground block mb-1">Priority</label>
                  <AppSelect
                    value={newTask.priority}
                    onChange={v => setNewTask(p => ({ ...p, priority: v }))}
                    options={PRIORITY_OPTIONS}
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-sm text-muted-foreground block mb-1">Start Date</label>
                  <input type="date" value={newTask.startDate} onChange={e => setNewTask(p => ({ ...p, startDate: e.target.value }))}
                    className="w-full p-2.5 text-sm border border-border rounded-xl bg-background focus:outline-none" />
                </div>
                <div>
                  <label className="text-sm text-muted-foreground block mb-1">Deadline</label>
                  <input type="date" value={newTask.deadline} onChange={e => setNewTask(p => ({ ...p, deadline: e.target.value }))}
                    className="w-full p-2.5 text-sm border border-border rounded-xl bg-background focus:outline-none" />
                </div>
              </div>
              <div>
                  <label className="text-sm text-muted-foreground block mb-1">Est. Hours</label>
                  <input type="number" value={newTask.estimatedHours} onChange={e => setNewTask(p => ({ ...p, estimatedHours: e.target.value }))}
                    className="w-full p-2.5 text-sm border border-border rounded-xl bg-background focus:outline-none"
                    placeholder="0" min="0" step="0.5" />
              </div>

              {/* Assign To — managers only */}
              {isManager && (
                <div>
                  <label className="text-sm text-muted-foreground block mb-1">Assign To</label>
                  <AppSelect
                    value={newTask.assignedToId}
                    onChange={v => setNewTask(p => ({ ...p, assignedToId: v }))}
                    emptyLabel="Unassigned (open)"
                    options={users.map(u => ({ value: u.id, label: `${u.firstName} ${u.lastName} (${u.role})` }))}
                  />
                </div>
              )}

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

      {/* Edit Task Modal */}
      {editTask && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4">
          <div className="bg-card border border-border rounded-2xl p-6 w-full max-w-lg shadow-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-semibold text-lg">Edit Task</h2>
              <button onClick={() => setEditTask(null)} className="text-muted-foreground hover:text-foreground">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleEdit} className="space-y-4">
              <div>
                <label className="text-sm text-muted-foreground block mb-1">Title *</label>
                <input value={editForm.title} onChange={e => setEditForm(p => ({ ...p, title: e.target.value }))}
                  className="w-full p-2.5 text-sm border border-border rounded-xl bg-background focus:outline-none focus:ring-2 focus:ring-primary/30"
                  required />
              </div>
              <div>
                <label className="text-sm text-muted-foreground block mb-1">Description</label>
                <textarea value={editForm.description} onChange={e => setEditForm(p => ({ ...p, description: e.target.value }))}
                  className="w-full p-2.5 text-sm border border-border rounded-xl bg-background resize-none focus:outline-none focus:ring-2 focus:ring-primary/30"
                  rows={2} />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-sm text-muted-foreground block mb-1">Priority</label>
                  <AppSelect
                    value={editForm.priority}
                    onChange={v => setEditForm(p => ({ ...p, priority: v }))}
                    options={PRIORITY_OPTIONS}
                  />
                </div>
                <div>
                  <label className="text-sm text-muted-foreground block mb-1">Est. Hours</label>
                  <input type="number" value={editForm.estimatedHours} onChange={e => setEditForm(p => ({ ...p, estimatedHours: e.target.value }))}
                    className="w-full p-2.5 text-sm border border-border rounded-xl bg-background focus:outline-none"
                    placeholder="0" min="0" step="0.5" />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-sm text-muted-foreground block mb-1">Start Date</label>
                  <input type="date" value={editForm.startDate} onChange={e => setEditForm(p => ({ ...p, startDate: e.target.value }))}
                    className="w-full p-2.5 text-sm border border-border rounded-xl bg-background focus:outline-none" />
                </div>
                <div>
                  <label className="text-sm text-muted-foreground block mb-1">Deadline</label>
                  <input type="date" value={editForm.deadline} onChange={e => setEditForm(p => ({ ...p, deadline: e.target.value }))}
                    className="w-full p-2.5 text-sm border border-border rounded-xl bg-background focus:outline-none" />
                </div>
              </div>
              <div className="flex gap-3 pt-2">
                <Button type="button" variant="outline" className="flex-1" onClick={() => setEditTask(null)}>Cancel</Button>
                <Button type="submit" disabled={editLoading} className="flex-1 text-white"
                  style={{ background: 'linear-gradient(135deg, #6366f1, #8b5cf6)' }}>
                  {editLoading ? <><Loader2 className="w-4 h-4 mr-2 animate-spin" />Saving...</> : 'Save Changes'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation */}
      {deleteTaskId && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4">
          <div className="bg-card border border-border rounded-2xl p-6 w-full max-w-sm shadow-2xl">
            <div className="flex items-center gap-3 mb-4">
              <div className="w-10 h-10 rounded-full bg-red-500/10 flex items-center justify-center flex-shrink-0">
                <Trash2 className="w-5 h-5 text-red-500" />
              </div>
              <div>
                <h2 className="font-semibold">Delete Task</h2>
                <p className="text-sm text-muted-foreground">This action cannot be undone.</p>
              </div>
            </div>
            <div className="flex gap-3">
              <Button variant="outline" className="flex-1" onClick={() => setDeleteTaskId(null)}>Cancel</Button>
              <Button
                className="flex-1 bg-red-500 hover:bg-red-600 text-white"
                disabled={deleteLoading}
                onClick={handleDelete}
              >
                {deleteLoading ? <><Loader2 className="w-4 h-4 mr-2 animate-spin" />Deleting...</> : 'Delete'}
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Assign Dialog */}
      {assignDialog && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4">
          <div className="bg-card border border-border rounded-2xl p-6 w-full max-w-sm shadow-2xl">
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-semibold">Assign Task</h2>
              <button onClick={() => { setAssignDialog(null); setAssignCapacity({}); }} className="text-muted-foreground hover:text-foreground">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="text-sm text-muted-foreground mb-4 font-medium line-clamp-2">{assignDialog.title}</div>
            {capacityLoading && (
              <div className="flex items-center justify-center py-4 text-muted-foreground text-xs gap-1.5">
                <Loader2 className="w-3.5 h-3.5 animate-spin" /> Loading capacity...
              </div>
            )}
            <div className="space-y-2 max-h-72 overflow-y-auto">
              {users.filter(u => u.role === 'employee').map(u => {
                const cap = assignCapacity[u.id];
                const isOver = cap?.overAllocated;
                const utilPct = cap ? Math.min(cap.utilization, 100) : 0;
                return (
                  <button key={u.id} onClick={() => handleAssign(u.id)}
                    className={cn(
                      'w-full flex flex-col gap-1.5 p-3 rounded-xl border transition-all text-left',
                      isOver
                        ? 'border-orange-500/30 bg-orange-500/5 hover:border-orange-500/50'
                        : 'border-border hover:border-indigo-500/30 hover:bg-indigo-500/5'
                    )}>
                    <div className="flex items-center gap-2">
                      <div className="w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold text-white flex-shrink-0"
                        style={{ background: isOver ? 'linear-gradient(135deg, #f97316, #ef4444)' : 'linear-gradient(135deg, #6366f1, #8b5cf6)' }}>
                        {u.firstName[0]}{u.lastName[0]}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="text-sm font-medium flex items-center gap-1.5">
                          {u.firstName} {u.lastName}
                          {isOver && <AlertTriangle className="w-3 h-3 text-orange-500 flex-shrink-0" />}
                        </div>
                        {cap && (
                          <div className="text-[10px] text-muted-foreground flex items-center gap-1">
                            <Clock className="w-2.5 h-2.5" />
                            {cap.committedHours}h committed · {cap.availableHours}h free · {cap.activeTasks} tasks
                          </div>
                        )}
                      </div>
                    </div>
                    {cap && (
                      <div className="w-full">
                        <div className="h-1.5 rounded-full bg-muted overflow-hidden">
                          <div
                            className={cn('h-full rounded-full transition-all', isOver ? 'bg-orange-500' : utilPct > 75 ? 'bg-amber-500' : 'bg-emerald-500')}
                            style={{ width: `${utilPct}%` }}
                          />
                        </div>
                        <div className="text-[10px] text-muted-foreground mt-0.5 text-right">{utilPct}% utilized</div>
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
            <Button variant="outline" className="w-full mt-3 text-xs" onClick={() => { setAssignDialog(null); setAssignCapacity({}); }}>Cancel</Button>
          </div>
        </div>
      )}
    </div>
  );
}
