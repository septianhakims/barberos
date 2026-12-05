"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BarChart3,
  CalendarClock,
  CalendarDays,
  ExternalLink,
  LayoutDashboard,
  LogOut,
  Menu,
  Scissors,
  Settings,
  ShieldCheck,
  Tags,
  UserRound,
  Users,
  Wallet,
  type LucideIcon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { Logo } from "@/components/public/logo";
import { ROLE_LABEL, type AppRole } from "@/lib/roles";
import { logoutAction } from "@/server/actions/auth";
import { cn } from "@/lib/utils";
import { NotificationBell, type BellItem } from "./notification-bell";

/** Icons are referenced by key so server layouts can pass plain-data nav items. */
const ICONS = {
  dashboard: LayoutDashboard,
  appointments: CalendarClock,
  schedule: CalendarDays,
  barbers: Scissors,
  services: Tags,
  customers: Users,
  transactions: Wallet,
  users: ShieldCheck,
  reports: BarChart3,
  settings: Settings,
  profile: UserRound,
} satisfies Record<string, LucideIcon>;

export type DashboardNavItem = { href: string; label: string; icon: keyof typeof ICONS };

type DashboardShellProps = {
  nav: DashboardNavItem[];
  user: { name: string; role: AppRole };
  areaLabel: string;
  notifications: { items: BellItem[]; unread: number };
  children: React.ReactNode;
};

export function DashboardShell({ nav, user, areaLabel, notifications, children }: DashboardShellProps) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  const renderNav = (onNavigate?: () => void) => (
    <ul className="space-y-1">
      {nav.map((item) => {
        const Icon = ICONS[item.icon];
        const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
        return (
          <li key={item.href}>
            <Link
              href={item.href}
              onClick={onNavigate}
              aria-current={active ? "page" : undefined}
              className={cn(
                "flex items-center gap-3 rounded-md px-3 py-2.5 text-sm transition-colors",
                active
                  ? "bg-sidebar-accent text-sidebar-accent-foreground"
                  : "text-muted-foreground hover:bg-sidebar-accent/60 hover:text-foreground",
              )}
            >
              <Icon className={cn("size-4", active && "text-primary")} />
              {item.label}
            </Link>
          </li>
        );
      })}
    </ul>
  );

  const renderFooter = () => (
    <div className="space-y-3 border-t border-sidebar-border p-4">
      <div className="flex items-center gap-3">
        <span className="grid size-9 place-items-center rounded-full bg-primary/15 text-sm text-primary">
          {user.name[0]?.toUpperCase()}
        </span>
        <div className="min-w-0">
          <p className="truncate text-sm text-foreground">{user.name}</p>
          <p className="text-xs text-muted-foreground">{ROLE_LABEL[user.role]}</p>
        </div>
      </div>
      <div className="flex gap-2">
        <Button asChild variant="ghost" size="sm" className="flex-1 justify-start text-muted-foreground">
          <Link href="/" target="_blank">
            <ExternalLink /> Website
          </Link>
        </Button>
        <form action={logoutAction} className="flex-1">
          <Button type="submit" variant="ghost" size="sm" className="w-full justify-start text-muted-foreground">
            <LogOut /> Sign out
          </Button>
        </form>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-svh flex-1">
      <aside className="sticky top-0 hidden h-svh w-64 shrink-0 flex-col border-r border-sidebar-border bg-sidebar lg:flex">
        <div className="flex h-16 items-center border-b border-sidebar-border px-5">
          <Logo />
        </div>
        <p className="eyebrow px-5 pt-6 pb-3">{areaLabel}</p>
        <nav aria-label={areaLabel} className="flex-1 overflow-y-auto px-3">
          {renderNav()}
        </nav>
        {renderFooter()}
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-border bg-background/85 px-5 backdrop-blur lg:justify-end lg:px-10">
          <span className="lg:hidden">
            <Logo />
          </span>
          <div className="flex items-center gap-1">
            <NotificationBell items={notifications.items} unread={notifications.unread} />
            <Sheet open={open} onOpenChange={setOpen}>
              <SheetTrigger asChild>
                <Button variant="ghost" size="icon" aria-label="Open navigation" className="lg:hidden">
                  <Menu />
                </Button>
              </SheetTrigger>
              <SheetContent side="left" className="flex w-72 flex-col bg-sidebar p-0">
                <SheetHeader className="border-b border-sidebar-border">
                  <SheetTitle className="font-display tracking-[0.18em]">BARBEROS</SheetTitle>
                  <SheetDescription>{areaLabel}</SheetDescription>
                </SheetHeader>
                <nav aria-label={areaLabel} className="flex-1 overflow-y-auto px-3 py-4">
                  {renderNav(() => setOpen(false))}
                </nav>
                {renderFooter()}
              </SheetContent>
            </Sheet>
          </div>
        </header>
        <main id="main" className="flex-1 px-5 py-8 sm:px-8 lg:px-10">
          {children}
        </main>
      </div>
    </div>
  );
}

export function PageTitle({
  title,
  description,
  actions,
}: {
  title: string;
  description?: React.ReactNode;
  actions?: React.ReactNode;
}) {
  return (
    <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="font-display text-3xl sm:text-4xl">{title}</h1>
        {description && <p className="mt-2 text-sm text-muted-foreground">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}
