'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState, useEffect } from 'react';
import {
  LayoutDashboard, CheckSquare, Zap, BarChart3, FolderKanban,
  Clock, Users, Shield, ChevronRight, TrendingUp,
  FileBarChart, LogOut, UserCheck,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { Badge } from '@/components/ui/badge';

interface SidebarUser {
  id: string;
  firstName: string;
  lastName: string;
  role: string;
}

type NavItem = {
  href: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  badge?: number;
};

// ── Role-scoped navigation ────────────────────────────────────────────────────

const NAV: Record<string, NavItem[]> = {
  employee: [
    { href: '/overview',  label: 'Overview',     icon: LayoutDashboard },
    { href: '/tasks',     label: 'Tasks',         icon: CheckSquare },
    { href: '/effort',    label: 'Effort Log',    icon: Clock },
    { href: '/skills',    label: 'My Skills',     icon: Zap },
    { href: '/projects',  label: 'Projects',      icon: FolderKanban },
    { href: '/career',    label: 'Career Path',   icon: TrendingUp },
  ],
  manager: [
    { href: '/overview',   label: 'Overview',    icon: LayoutDashboard },
    { href: '/tasks',      label: 'Tasks',       icon: CheckSquare },
    { href: '/projects',   label: 'Projects',    icon: FolderKanban },
    { href: '/effort',     label: 'Effort Log',  icon: Clock },
    { href: '/reports',    label: 'Reports',     icon: FileBarChart },
    { href: '/analytics',  label: 'Analytics',   icon: BarChart3 },
    { href: '/team',       label: 'Team',        icon: Users },
  ],
  admin: [
    { href: '/overview',   label: 'Overview',    icon: LayoutDashboard },
    { href: '/tasks',      label: 'Tasks',       icon: CheckSquare },
    { href: '/projects',   label: 'Projects',    icon: FolderKanban },
    { href: '/effort',     label: 'Effort Log',  icon: Clock },
    { href: '/reports',    label: 'Reports',     icon: FileBarChart },
    { href: '/analytics',  label: 'Analytics',   icon: BarChart3 },
    { href: '/team',       label: 'Team',        icon: Users },
  ],
  executive: [
    { href: '/overview',   label: 'Overview',    icon: LayoutDashboard },
    { href: '/projects',   label: 'Projects',    icon: FolderKanban },
    { href: '/reports',    label: 'Reports',     icon: FileBarChart },
    { href: '/analytics',  label: 'Analytics',   icon: BarChart3 },
    { href: '/team',       label: 'Team',        icon: Users },
  ],
};

const ADMIN_ITEMS: Record<string, NavItem[]> = {
  admin:     [{ href: '/admin',     label: 'Admin Panel', icon: Shield    }],
  executive: [{ href: '/admin',     label: 'Admin Panel', icon: Shield    }],
  manager:   [{ href: '/approvals', label: 'Approvals',   icon: UserCheck }],
};

// ── Reusable nav link ─────────────────────────────────────────────────────────

function NavLink({ item, active }: { item: NavItem; active: boolean }) {
  return (
    <Link
      href={item.href}
      className={cn(
        'group flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm transition-all duration-150',
        active
          ? 'bg-sidebar-accent text-sidebar-accent-foreground font-semibold'
          : 'text-sidebar-foreground/65 hover:text-sidebar-foreground hover:bg-sidebar-accent/60',
      )}
    >
      <item.icon className={cn(
        'w-4 h-4 flex-shrink-0 transition-colors',
        active
          ? 'text-indigo-500'
          : 'text-sidebar-foreground/40 group-hover:text-indigo-500',
      )} />
      <span className="flex-1">{item.label}</span>
      {item.badge !== undefined && item.badge > 0 && (
        <Badge className="h-5 px-1.5 text-[10px] bg-indigo-500/20 text-indigo-500 border-0 font-semibold">
          {item.badge}
        </Badge>
      )}
      {active && <ChevronRight className="w-3 h-3 text-indigo-500 opacity-60" />}
    </Link>
  );
}

// ── Sidebar ───────────────────────────────────────────────────────────────────

export function Sidebar() {
  const pathname = usePathname();
  const [user, setUser] = useState<SidebarUser | null>(null);

  useEffect(() => {
    fetch('/api/auth/me')
      .then(r => r.ok ? r.json() : null)
      .then(data => { if (data) setUser(data); });
  }, []);

  const handleLogout = async () => {
    await fetch('/api/auth/logout', { method: 'POST' });
    window.location.href = '/login';
  };

  const role = user?.role ?? 'employee';
  const navItems    = NAV[role] ?? NAV.employee;
  const adminItems  = ADMIN_ITEMS[role] ?? [];
  const showAdmin   = adminItems.length > 0;

  // Live pending-approval count for managers
  const [pendingCount, setPendingCount] = useState(0);
  useEffect(() => {
    if (role !== 'manager') return;
    fetch('/api/users/pending').then(r => r.ok ? r.json() : []).then(d => {
      setPendingCount(Array.isArray(d) ? d.length : 0);
    });
  }, [role]);

  const roleLabel: Record<string, string> = {
    employee:  'Employee',
    manager:   'Manager',
    admin:     'Admin',
    executive: 'Executive',
  };

  const roleBadgeStyle: Record<string, string> = {
    employee:  'bg-blue-500/12 text-blue-500',
    manager:   'bg-indigo-500/12 text-indigo-500',
    admin:     'bg-red-500/12 text-red-500',
    executive: 'bg-amber-500/12 text-amber-600',
  };

  return (
    <aside
      className="fixed left-0 top-0 h-full w-64 flex flex-col z-40 border-r border-sidebar-border"
      style={{ background: 'var(--sidebar)' }}
    >
      {/* Logo */}
      <div className="flex items-center gap-3 px-5 py-5 border-b border-sidebar-border">
        <div className="relative flex-shrink-0">
          <div
            className="w-9 h-9 rounded-xl flex items-center justify-center"
            style={{ background: 'linear-gradient(135deg, #6366f1, #8b5cf6)' }}
          >
            <svg viewBox="0 0 24 24" fill="none" className="w-4 h-4">
              <path
                d="M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5"
                stroke="white" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"
              />
            </svg>
          </div>
          <div className="absolute -top-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-emerald-400 border-2 border-sidebar" />
        </div>
        <div>
          <span className="font-bold text-base text-sidebar-foreground tracking-tight">SkillForge</span>
          <div className="text-[10px] text-sidebar-foreground/40 -mt-0.5">Workforce Platform</div>
        </div>
      </div>

      {/* Nav */}
      <nav className="flex-1 px-3 py-4 space-y-0.5 overflow-y-auto">
        {navItems.map(item => (
          <NavLink
            key={item.href}
            item={item}
            active={pathname === item.href || pathname.startsWith(item.href + '/')}
          />
        ))}

        {showAdmin && (
          <>
            <div className="pt-4 pb-1.5 px-3">
              <span className="text-[10px] uppercase tracking-[0.15em] text-sidebar-foreground/30 font-semibold">
                Administration
              </span>
            </div>
            {adminItems.map(item => (
              <NavLink
                key={item.href}
                item={role === 'manager' && item.href === '/approvals'
                  ? { ...item, badge: pendingCount }
                  : item}
                active={pathname === item.href}
              />
            ))}
          </>
        )}
      </nav>

      {/* User card */}
      <div className="p-3 border-t border-sidebar-border space-y-1">
        <div className="flex items-center gap-3 px-2 py-2 rounded-xl">
          {/* Avatar */}
          <div
            className="w-8 h-8 rounded-full flex items-center justify-center text-white text-xs font-bold flex-shrink-0"
            style={{ background: 'linear-gradient(135deg, #6366f1, #8b5cf6)' }}
          >
            {user ? `${user.firstName[0]}${user.lastName[0]}` : '?'}
          </div>

          <div className="flex-1 min-w-0">
            <div className="text-sm font-semibold text-sidebar-foreground truncate leading-tight">
              {user ? `${user.firstName} ${user.lastName}` : 'Loading…'}
            </div>
            {user && (
              <span className={cn(
                'text-[10px] font-medium px-1.5 py-0.5 rounded-md mt-0.5 inline-block',
                roleBadgeStyle[role] ?? 'bg-muted text-muted-foreground',
              )}>
                {roleLabel[role] ?? role}
              </span>
            )}
          </div>
        </div>

        <button
          onClick={handleLogout}
          className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-xs text-sidebar-foreground/45 hover:text-red-500 hover:bg-red-500/8 transition-colors"
        >
          <LogOut className="w-3.5 h-3.5" />
          Sign out
        </button>
      </div>
    </aside>
  );
}
