'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import { Bell, Search, Sun, Moon, X, ArrowRight,
  LayoutDashboard, CheckSquare, FolderKanban, Clock, Zap,
  FileBarChart, BarChart3, Users, TrendingUp, Shield,
  SunMoon, LogOut,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { useRouter } from 'next/navigation';

// ── Types ─────────────────────────────────────────────────────────────────────

interface NotifItem {
  id: string; type: string; title: string;
  message: string; read: boolean; href: string | null; createdAt: string;
}

interface CmdItem {
  label: string;
  hint?: string;
  icon: React.ComponentType<{ className?: string }>;
  action: () => void;
  group: 'Pages' | 'Actions';
  keywords?: string;
}

// ── Command palette items (built inside component so router is in scope) ──────

function useCommandItems(toggleDark: () => void, handleLogout: () => void): CmdItem[] {
  const router = useRouter();
  return [
    { group: 'Pages', icon: LayoutDashboard, label: 'Overview',     hint: '/overview',  action: () => router.push('/overview'),  keywords: 'dashboard home' },
    { group: 'Pages', icon: CheckSquare,     label: 'Tasks',        hint: '/tasks',     action: () => router.push('/tasks'),     keywords: 'kanban board' },
    { group: 'Pages', icon: FolderKanban,    label: 'Projects',     hint: '/projects',  action: () => router.push('/projects'),  keywords: '' },
    { group: 'Pages', icon: Clock,           label: 'Effort Log',   hint: '/effort',    action: () => router.push('/effort'),    keywords: 'timesheet hours' },
    { group: 'Pages', icon: Zap,             label: 'My Skills',    hint: '/skills',    action: () => router.push('/skills'),    keywords: 'skill profile' },
    { group: 'Pages', icon: FileBarChart,    label: 'Reports',      hint: '/reports',   action: () => router.push('/reports'),   keywords: 'csv export' },
    { group: 'Pages', icon: BarChart3,       label: 'Analytics',    hint: '/analytics', action: () => router.push('/analytics'), keywords: 'burnout heatmap' },
    { group: 'Pages', icon: Users,           label: 'Team',         hint: '/team',      action: () => router.push('/team'),      keywords: 'members workload' },
    { group: 'Pages', icon: TrendingUp,      label: 'Career Path',  hint: '/career',    action: () => router.push('/career'),    keywords: 'growth path' },
    { group: 'Pages', icon: Shield,          label: 'Admin Panel',  hint: '/admin',     action: () => router.push('/admin'),     keywords: 'users audit' },
    { group: 'Actions', icon: SunMoon, label: 'Toggle theme', action: toggleDark,   keywords: 'dark light mode' },
    { group: 'Actions', icon: LogOut,   label: 'Sign out',    action: handleLogout, keywords: 'logout' },
  ];
}

// ── Command palette overlay ───────────────────────────────────────────────────

function CommandPalette({
  open, onClose, toggleDark,
}: {
  open: boolean; onClose: () => void; toggleDark: () => void;
}) {
  const router = useRouter();
  const [query,  setQuery]  = useState('');
  const [cursor, setCursor] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  const handleLogout = async () => {
    await fetch('/api/auth/logout', { method: 'POST' });
    window.location.href = '/login';
  };

  const allItems = useCommandItems(toggleDark, handleLogout);

  const filtered = query.trim() === ''
    ? allItems
    : allItems.filter(i =>
        [i.label, i.hint ?? '', i.keywords ?? '']
          .join(' ').toLowerCase()
          .includes(query.toLowerCase())
      );

  // Groups for rendering
  const groups = Array.from(new Set(filtered.map(i => i.group)));

  // Reset cursor when query changes
  useEffect(() => { setCursor(0); }, [query]);

  // Focus input when opened
  useEffect(() => {
    if (open) { setQuery(''); setCursor(0); setTimeout(() => inputRef.current?.focus(), 10); }
  }, [open]);

  // Keyboard navigation
  useEffect(() => {
    if (!open) return;
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { onClose(); return; }
      if (e.key === 'ArrowDown') { e.preventDefault(); setCursor(c => Math.min(c + 1, filtered.length - 1)); }
      if (e.key === 'ArrowUp')   { e.preventDefault(); setCursor(c => Math.max(c - 1, 0)); }
      if (e.key === 'Enter' && filtered[cursor]) {
        filtered[cursor].action();
        onClose();
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [open, filtered, cursor, onClose]);

  if (!open) return null;

  let runningIdx = 0;

  return (
    <div
      className="fixed inset-0 z-[200] flex items-start justify-center pt-[15vh] px-4"
      style={{ background: 'rgba(0,0,0,0.45)', backdropFilter: 'blur(4px)' }}
      onClick={onClose}
    >
      <div
        className="w-full max-w-[520px] rounded-2xl border border-border bg-popover shadow-2xl overflow-hidden"
        onClick={e => e.stopPropagation()}
      >
        {/* Search input */}
        <div className="flex items-center gap-3 px-4 py-3.5 border-b border-border">
          <Search className="w-4 h-4 text-muted-foreground flex-shrink-0" />
          <input
            ref={inputRef}
            value={query}
            onChange={e => setQuery(e.target.value)}
            placeholder="Search pages, actions…"
            className="flex-1 bg-transparent text-sm text-foreground placeholder:text-muted-foreground focus:outline-none"
          />
          {query && (
            <button onClick={() => setQuery('')} className="text-muted-foreground hover:text-foreground transition-colors">
              <X className="w-3.5 h-3.5" />
            </button>
          )}
          <kbd className="text-[10px] text-muted-foreground bg-muted px-1.5 py-0.5 rounded border border-border flex-shrink-0">
            ESC
          </kbd>
        </div>

        {/* Results */}
        <div className="max-h-[380px] overflow-y-auto py-2">
          {filtered.length === 0 ? (
            <div className="px-4 py-8 text-center text-sm text-muted-foreground">No results for "{query}"</div>
          ) : (
            groups.map(group => {
              const groupItems = filtered.filter(i => i.group === group);
              return (
                <div key={group}>
                  <div className="px-3 pt-3 pb-1">
                    <span className="text-[10px] font-semibold text-muted-foreground/60 uppercase tracking-widest">{group}</span>
                  </div>
                  {groupItems.map(item => {
                    const idx = runningIdx++;
                    const active = cursor === idx;
                    return (
                      <button
                        key={item.label}
                        onMouseEnter={() => setCursor(idx)}
                        onClick={() => { item.action(); onClose(); }}
                        className={cn(
                          'w-full flex items-center gap-3 px-3 py-2.5 mx-1 rounded-xl text-sm transition-colors',
                          active ? 'bg-muted text-foreground' : 'text-muted-foreground hover:bg-muted/50 hover:text-foreground',
                        )}
                        style={{ width: 'calc(100% - 8px)' }}
                      >
                        <item.icon className={cn(
                            'w-4 h-4 flex-shrink-0 transition-colors',
                            active ? 'text-foreground' : 'text-muted-foreground',
                          )} />
                        <span className="flex-1 text-left font-medium">{item.label}</span>
                        {item.hint && (
                          <span className="text-xs text-muted-foreground/50 font-mono">{item.hint}</span>
                        )}
                        {active && <ArrowRight className="w-3.5 h-3.5 text-muted-foreground/50 flex-shrink-0" />}
                      </button>
                    );
                  })}
                </div>
              );
            })
          )}
        </div>

        {/* Footer hint */}
        <div className="px-4 py-2.5 border-t border-border flex items-center gap-4">
          {[['↑↓', 'Navigate'], ['↵', 'Select'], ['Esc', 'Close']].map(([k, l]) => (
            <div key={k} className="flex items-center gap-1.5">
              <kbd className="text-[10px] text-muted-foreground bg-muted px-1.5 py-0.5 rounded border border-border">{k}</kbd>
              <span className="text-[10px] text-muted-foreground/60">{l}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

// ── Topbar ────────────────────────────────────────────────────────────────────

export function Topbar({ title }: { title?: string }) {
  const [dark,       setDark]       = useState(true);
  const [notifOpen,  setNotifOpen]  = useState(false);
  const [cmdOpen,    setCmdOpen]    = useState(false);
  const [notifications, setNotifications] = useState<NotifItem[]>([]);

  // Sync icon with actual DOM class after hydration
  useEffect(() => { setDark(document.documentElement.classList.contains('dark')); }, []);

  // ⌘K / Ctrl+K listener
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault();
        setCmdOpen(o => !o);
        setNotifOpen(false);
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, []);

  const fetchNotifications = async () => {
    try {
      const res = await fetch('/api/notifications');
      if (res.ok) setNotifications((await res.json()) ?? []);
    } catch {}
  };

  useEffect(() => { fetchNotifications(); }, []);
  useEffect(() => { if (notifOpen) fetchNotifications(); }, [notifOpen]);

  const unread = notifications.filter(n => !n.read).length;

  const toggleDark = () => {
    const isDark = document.documentElement.classList.contains('dark');
    if (isDark) {
      document.documentElement.classList.remove('dark');
      try { localStorage.setItem('sf-theme', 'light'); } catch {}
      setDark(false);
    } else {
      document.documentElement.classList.add('dark');
      try { localStorage.setItem('sf-theme', 'dark'); } catch {}
      setDark(true);
    }
  };

  const markAllRead = async () => {
    await fetch('/api/notifications', {
      method: 'PATCH', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ all: true }),
    });
    await fetchNotifications();
  };

  const handleNotifClick = async (n: NotifItem) => {
    if (!n.read) {
      await fetch('/api/notifications', {
        method: 'PATCH', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: n.id }),
      });
      await fetchNotifications();
    }
    if (n.href) window.location.href = n.href;
  };

  return (
    <>
      {/* Command palette */}
      <CommandPalette open={cmdOpen} onClose={() => setCmdOpen(false)} toggleDark={toggleDark} />

      <header className="h-16 flex items-center justify-between px-6 border-b border-border bg-background/80 backdrop-blur-sm sticky top-0 z-30">
        {/* Title */}
        <h1 className="text-lg font-semibold text-foreground">{title}</h1>

        {/* Search trigger — clicking opens palette */}
        <div className="flex-1 max-w-md mx-6">
          <button
            onClick={() => { setCmdOpen(true); setNotifOpen(false); }}
            className="w-full flex items-center gap-2 pl-3 pr-3 py-2 text-sm bg-muted/50 border border-border rounded-xl text-muted-foreground hover:border-primary/40 hover:bg-muted transition-all group"
          >
            <Search className="w-4 h-4 flex-shrink-0" />
            <span className="flex-1 text-left">Search pages, actions…</span>
            <kbd className="hidden sm:flex items-center gap-0.5 text-[10px] bg-background border border-border px-1.5 py-0.5 rounded group-hover:border-primary/30 transition-colors">
              <span className="text-[11px]">⌘</span>K
            </kbd>
          </button>
        </div>

        {/* Right actions */}
        <div className="flex items-center gap-1.5">
          {/* Theme toggle */}
          <Button variant="ghost" size="sm" className="w-9 h-9 p-0 rounded-full" onClick={toggleDark}>
            {dark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </Button>

          {/* Notifications */}
          <div className="relative">
            <Button variant="ghost" size="sm"
              className="w-9 h-9 p-0 rounded-full relative"
              onClick={() => { setNotifOpen(o => !o); setCmdOpen(false); }}
            >
              <Bell className="w-4 h-4" />
              {unread > 0 && (
                <span className="absolute top-1 right-1 w-4 h-4 bg-red-500 text-white text-[9px] font-bold rounded-full flex items-center justify-center">
                  {unread}
                </span>
              )}
            </Button>

            {notifOpen && (
              <div className="absolute right-0 top-12 w-80 bg-popover border border-border rounded-2xl shadow-2xl z-50 overflow-hidden">
                <div className="px-4 py-3 border-b border-border flex items-center justify-between">
                  <span className="font-semibold text-sm text-foreground">Notifications</span>
                  <div className="flex items-center gap-2">
                    {unread > 0 && <Badge variant="secondary" className="text-xs">{unread} new</Badge>}
                    {unread > 0 && (
                      <button onClick={markAllRead} className="text-[10px] text-primary hover:underline">
                        Mark all read
                      </button>
                    )}
                  </div>
                </div>
                <div className="max-h-80 overflow-y-auto">
                  {notifications.length === 0 ? (
                    <div className="px-4 py-8 text-center text-sm text-muted-foreground">No notifications</div>
                  ) : notifications.map(n => (
                    <div key={n.id} onClick={() => handleNotifClick(n)}
                      className={cn(
                        'px-4 py-3 hover:bg-muted/50 cursor-pointer border-b border-border/50 last:border-0 transition-colors',
                        !n.read && 'bg-indigo-500/5',
                      )}
                    >
                      <div className="flex items-start gap-3">
                        <div className={cn('mt-0.5 w-2 h-2 rounded-full flex-shrink-0',
                          !n.read ? 'bg-indigo-500' : 'bg-transparent')} />
                        <div className="flex-1 min-w-0">
                          <div className="text-sm font-medium text-foreground">{n.title}</div>
                          <div className="text-xs text-muted-foreground mt-0.5 line-clamp-2">{n.message}</div>
                          <div className="text-[10px] text-muted-foreground/60 mt-1">
                            {new Date(n.createdAt).toLocaleString()}
                          </div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
                <div className="px-4 py-3 border-t border-border">
                  <button className="w-full text-xs text-primary hover:underline">View all</button>
                </div>
              </div>
            )}
          </div>
        </div>
      </header>
    </>
  );
}
