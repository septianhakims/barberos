"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { LayoutDashboard, LogOut, User } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { ROLE_LABEL, type AppRole } from "@/lib/roles";
import { logoutAction } from "@/server/actions/auth";

export type MeResponse = { user: { firstName: string; role: AppRole; home: string } | null };

/** Fetches the signed-in identity once per navigation (public pages are cached). */
export function useMe() {
  const pathname = usePathname();
  const [me, setMe] = useState<MeResponse["user"] | undefined>(undefined);

  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/me", { signal: controller.signal, cache: "no-store" })
      .then((r) => (r.ok ? (r.json() as Promise<MeResponse>) : { user: null }))
      .then((d) => setMe(d.user))
      .catch(() => undefined);
    return () => controller.abort();
  }, [pathname]);

  return me;
}

/** Header account control: "Sign in" when signed out, a menu when signed in. */
export function UserMenu({ me }: { me: MeResponse["user"] | undefined }) {
  if (me === undefined) return <span className="inline-block h-8 w-16" aria-hidden />;

  if (me === null) {
    return (
      <Button asChild variant="ghost" size="sm" className="text-muted-foreground">
        <Link href="/login">Sign in</Link>
      </Button>
    );
  }

  const isCustomer = me.role === "CUSTOMER";
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="sm" className="gap-2 text-foreground">
          <span className="grid size-6 place-items-center rounded-full bg-primary/15 text-xs text-primary">
            {me.firstName[0]?.toUpperCase()}
          </span>
          {me.firstName}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56">
        <DropdownMenuLabel className="font-normal">
          <span className="block text-sm text-foreground">{me.firstName}</span>
          <span className="text-xs text-muted-foreground">{ROLE_LABEL[me.role]}</span>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild>
          <Link href={me.home}>
            <LayoutDashboard /> {isCustomer ? "My appointments" : "Dashboard"}
          </Link>
        </DropdownMenuItem>
        {isCustomer && (
          <DropdownMenuItem asChild>
            <Link href="/account/profile">
              <User /> Profile
            </Link>
          </DropdownMenuItem>
        )}
        <DropdownMenuSeparator />
        <form action={logoutAction}>
          <DropdownMenuItem asChild>
            <button type="submit" className="w-full">
              <LogOut /> Sign out
            </button>
          </DropdownMenuItem>
        </form>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
