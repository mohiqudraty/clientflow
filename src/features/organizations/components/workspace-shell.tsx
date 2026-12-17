"use client";

import {
  Activity,
  BarChart3,
  Bell,
  CheckSquare,
  ChevronDown,
  CreditCard,
  GitBranch,
  Kanban,
  LayoutDashboard,
  LogOut,
  Menu,
  Plus,
  Settings,
  Shield,
  Target,
  Users,
  UsersRound,
  X,
} from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState, useTransition, type ReactNode } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { CommandSearch } from "@/features/organizations/components/command-search";
import { cn, formatDate, getInitials } from "@/lib/utils";
import { logoutAction } from "@/server/actions/auth.actions";
import { markAllNotificationsReadAction } from "@/server/actions/engagement.actions";
import type { RoleKey } from "@/types";

export interface WorkspaceOption {
  id: string;
  name: string;
  slug: string;
  plan: string;
  roleKey: RoleKey;
  roleName: string;
}

export interface NotificationPreview {
  id: string;
  title: string;
  body: string;
  linkUrl: string | null;
  readAt: string | null;
  createdAt: string;
}

interface WorkspaceShellProps {
  activeOrg: WorkspaceOption;
  organizations: WorkspaceOption[];
  notifications: NotificationPreview[];
  user: {
    name: string;
    email: string;
    isPlatformAdmin: boolean;
  };
  children: ReactNode;
}

export function WorkspaceShell({
  activeOrg,
  organizations,
  notifications,
  user,
  children,
}: WorkspaceShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [switcherOpen, setSwitcherOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);

  const unreadCount = notifications.filter((n) => !n.readAt).length;

  const handleMarkAllRead = () => {
    startTransition(async () => {
      await markAllNotificationsReadAction(activeOrg.slug);
      router.refresh();
    });
  };

  const base = `/w/${activeOrg.slug}`;

  const navGroups = [
    {
      label: "Overview",
      items: [
        { name: "Dashboard", href: base, icon: LayoutDashboard, exact: true },
        { name: "Analytics", href: `${base}/analytics`, icon: BarChart3 },
      ],
    },
    {
      label: "CRM",
      items: [
        { name: "Customers", href: `${base}/customers`, icon: Users },
        { name: "Leads", href: `${base}/leads`, icon: Target },
        { name: "Sales Pipeline", href: `${base}/pipeline`, icon: Kanban },
        { name: "Tasks", href: `${base}/tasks`, icon: CheckSquare },
        { name: "Activities", href: `${base}/activities`, icon: Activity },
      ],
    },
    {
      label: "Automation",
      items: [{ name: "Workflows", href: `${base}/workflows`, icon: GitBranch }],
    },
    {
      label: "Workspace",
      items: [
        { name: "Team", href: `${base}/team`, icon: UsersRound },
        { name: "Billing", href: `${base}/billing`, icon: CreditCard },
        { name: "Settings", href: `${base}/settings`, icon: Settings },
      ],
    },
  ];

  const isActive = (href: string, exact?: boolean) =>
    exact ? pathname === href : pathname === href || pathname.startsWith(`${href}/`);

  const sidebarContent = (
    <div className="flex h-full flex-col bg-slate-950 text-slate-200">
      {/* Workspace Switcher */}
      <div className="relative border-b border-slate-800 p-4">
        <button
          type="button"
          onClick={() => setSwitcherOpen((prev) => !prev)}
          className="flex w-full items-center justify-between rounded-lg bg-slate-900 px-3 py-2.5 text-left transition-colors hover:bg-slate-800 cursor-pointer"
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-brand text-xs font-bold text-white">
              {getInitials(activeOrg.name)}
            </span>
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-white">
                {activeOrg.name}
              </p>
              <p className="truncate text-xs text-slate-400">
                {activeOrg.roleName} · {activeOrg.plan}
              </p>
            </div>
          </div>
          <ChevronDown className="h-4 w-4 shrink-0 text-slate-400" />
        </button>

        {switcherOpen && (
          <div className="absolute left-4 right-4 top-[72px] z-40 rounded-lg border border-slate-700 bg-slate-900 p-1.5 shadow-xl">
            <p className="px-2.5 py-1 text-[11px] font-medium uppercase tracking-wider text-slate-400">
              Switch workspace
            </p>
            {organizations.map((org) => (
              <button
                key={org.id}
                type="button"
                onClick={() => {
                  setSwitcherOpen(false);
                  setMobileOpen(false);
                  router.push(`/w/${org.slug}`);
                }}
                className={cn(
                  "flex w-full items-center justify-between rounded-md px-2.5 py-2 text-left text-sm transition-colors cursor-pointer",
                  org.slug === activeOrg.slug
                    ? "bg-brand/20 text-white font-medium"
                    : "text-slate-300 hover:bg-slate-800"
                )}
              >
                <span className="truncate">{org.name}</span>
                <span className="text-[11px] text-slate-400">{org.plan}</span>
              </button>
            ))}
            <div className="my-1 border-t border-slate-800" />
            <Link
              href="/onboarding"
              onClick={() => {
                setSwitcherOpen(false);
                setMobileOpen(false);
              }}
              className="flex items-center gap-2 rounded-md px-2.5 py-2 text-xs font-medium text-indigo-300 hover:bg-slate-800"
            >
              <Plus className="h-3.5 w-3.5" />
              New organization
            </Link>
          </div>
        )}
      </div>

      {/* Navigation */}
      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-6">
        {navGroups.map((group) => (
          <div key={group.label}>
            <p className="px-3 mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              {group.label}
            </p>
            <div className="space-y-0.5">
              {group.items.map((item) => {
                const Icon = item.icon;
                const active = isActive(item.href, item.exact);
                return (
                  <Link
                    key={item.name}
                    href={item.href}
                    onClick={() => setMobileOpen(false)}
                    className={cn(
                      "flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm transition-colors",
                      active
                        ? "bg-brand text-white font-medium shadow-xs"
                        : "text-slate-300 hover:bg-slate-900 hover:text-white"
                    )}
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    <span>{item.name}</span>
                  </Link>
                );
              })}
            </div>
          </div>
        ))}

        {user.isPlatformAdmin && (
          <div>
            <p className="px-3 mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              Platform
            </p>
            <Link
              href="/admin"
              onClick={() => setMobileOpen(false)}
              className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm text-amber-300 hover:bg-slate-900"
            >
              <Shield className="h-4 w-4 shrink-0" />
              <span>Platform Admin</span>
            </Link>
          </div>
        )}
      </nav>

      {/* User Footer */}
      <div className="border-t border-slate-800 p-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-slate-800 text-xs font-semibold text-slate-200">
              {getInitials(user.name)}
            </span>
            <div className="min-w-0">
              <p className="truncate text-sm font-medium text-white">
                {user.name}
              </p>
              <p className="truncate text-xs text-slate-400">{user.email}</p>
            </div>
          </div>
          <form action={logoutAction}>
            <Button
              type="submit"
              variant="ghost"
              size="icon"
              title="Sign out"
              className="text-slate-400 hover:bg-slate-800 hover:text-white"
            >
              <LogOut className="h-4 w-4" />
            </Button>
          </form>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-background">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block lg:w-64 lg:shrink-0">
        <div className="sticky top-0 h-screen">{sidebarContent}</div>
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-950/60"
            onClick={() => setMobileOpen(false)}
          />
          <div className="relative z-10 w-72 max-w-[85vw]">{sidebarContent}</div>
        </div>
      )}

      {/* Main Column */}
      <div className="flex flex-1 flex-col min-w-0 overflow-x-hidden">
        <header className="sticky top-0 z-20 flex h-14 items-center justify-between gap-2 border-b border-border bg-card/90 px-4 backdrop-blur-md lg:px-8">
          <div className="flex items-center gap-2.5 min-w-0">
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="lg:hidden shrink-0"
              onClick={() => setMobileOpen((prev) => !prev)}
              aria-label="Toggle navigation"
            >
              {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </Button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="font-semibold text-foreground truncate">
                {activeOrg.name}
              </span>
              <Badge
                variant="outline"
                className="hidden sm:inline-flex shrink-0 font-mono text-[11px]"
              >
                {activeOrg.slug}
              </Badge>
            </div>
          </div>

          <div className="relative flex items-center gap-2 shrink-0">
            <CommandSearch orgSlug={activeOrg.slug} />
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={() => setNotifOpen((prev) => !prev)}
              aria-label="Notifications"
              className="relative"
            >
              <Bell className="h-4 w-4" />
              {unreadCount > 0 && (
                <span className="absolute right-1.5 top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-brand px-1 text-[10px] font-bold text-white">
                  {unreadCount}
                </span>
              )}
            </Button>

            {notifOpen && (
              <div className="absolute right-0 top-11 z-40 w-[min(20rem,calc(100vw-2rem))] rounded-xl border border-border bg-card shadow-xl">
                <div className="flex items-center justify-between border-b border-border px-4 py-3">
                  <p className="text-sm font-semibold">Notifications</p>
                  {unreadCount > 0 && (
                    <button
                      type="button"
                      disabled={isPending}
                      onClick={handleMarkAllRead}
                      className="text-xs font-medium text-brand hover:underline cursor-pointer"
                    >
                      Mark all read
                    </button>
                  )}
                </div>
                <div className="max-h-72 overflow-y-auto divide-y divide-border">
                  {notifications.length === 0 ? (
                    <p className="p-4 text-center text-xs text-muted-foreground">
                      You&apos;re all caught up.
                    </p>
                  ) : (
                    notifications.map((n) => (
                      <div
                        key={n.id}
                        className={cn(
                          "px-4 py-3 text-xs",
                          !n.readAt && "bg-indigo-50/40"
                        )}
                      >
                        {n.linkUrl ? (
                          <Link
                            href={n.linkUrl}
                            onClick={() => setNotifOpen(false)}
                            className="font-medium text-foreground hover:text-brand"
                          >
                            {n.title}
                          </Link>
                        ) : (
                          <p className="font-medium text-foreground">{n.title}</p>
                        )}
                        <p className="mt-0.5 text-muted-foreground">{n.body}</p>
                        <p className="mt-1 text-[10px] text-muted-foreground">
                          {formatDate(n.createdAt)}
                        </p>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}

            <Badge variant="secondary" className="hidden md:inline-flex">
              {activeOrg.roleName}
            </Badge>
          </div>
        </header>

        <main className="flex-1 w-full max-w-[1400px] mx-auto px-5 py-6 sm:px-8 sm:py-8">
          {children}
        </main>
      </div>
    </div>
  );
}
