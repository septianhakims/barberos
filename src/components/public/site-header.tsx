"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu } from "lucide-react";
import { gsap, ScrollTrigger, useGSAP } from "@/lib/gsap";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { cn } from "@/lib/utils";
import { Logo } from "./logo";
import { BOOKING_HREF, publicNav } from "./nav-links";
import { UserMenu, useMe } from "@/components/auth/user-menu";
import { logoutAction } from "@/server/actions/auth";

/**
 * Fixed header. Transparent over the hero, gains a blurred backdrop once the
 * page scrolls, hides while scrolling down and returns on scroll up.
 */
export function SiteHeader() {
  const pathname = usePathname();
  const header = useRef<HTMLElement>(null);
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);
  const me = useMe();

  useGSAP(
    () => {
      const el = header.current;
      if (!el) return;
      const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      const st = ScrollTrigger.create({
        start: 0,
        end: "max",
        onUpdate(self) {
          const y = self.scroll();
          setScrolled(y > 24);
          if (reduce) return;
          const hide = self.direction === 1 && y > 240;
          gsap.to(el, {
            yPercent: hide ? -100 : 0,
            duration: 0.35,
            ease: "power2.out",
            overwrite: "auto",
          });
        },
      });
      return () => st.kill();
    },
    { scope: header },
  );

  const isActive = (href: string) => pathname === href || pathname.startsWith(`${href}/`);

  return (
    <header
      ref={header}
      className={cn(
        "fixed inset-x-0 top-0 z-50 transition-[background-color,border-color,backdrop-filter] duration-300",
        scrolled || open
          ? "border-b border-border bg-background/80 backdrop-blur-md"
          : "border-b border-transparent bg-transparent",
      )}
    >
      <div className="mx-auto flex h-18 max-w-7xl items-center justify-between gap-6 px-5 sm:px-8">
        <Logo />

        <nav aria-label="Main" className="hidden items-center gap-9 md:flex">
          {publicNav.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              aria-current={isActive(item.href) ? "page" : undefined}
              className={cn(
                "relative text-[0.8rem] tracking-[0.2em] uppercase transition-colors",
                "after:absolute after:-bottom-1.5 after:left-0 after:h-px after:w-full after:origin-left after:scale-x-0 after:bg-primary after:transition-transform after:duration-300 hover:after:scale-x-100",
                isActive(item.href)
                  ? "text-foreground after:scale-x-100"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              {item.label}
            </Link>
          ))}
        </nav>

        <div className="hidden items-center gap-2 md:flex">
          <UserMenu me={me} />
          <Button asChild size="sm" className="px-5 tracking-wide">
            <Link href={BOOKING_HREF}>Book a chair</Link>
          </Button>
        </div>

        <Sheet open={open} onOpenChange={setOpen}>
          <SheetTrigger asChild>
            <Button variant="ghost" size="icon" className="md:hidden" aria-label="Open menu">
              <Menu className="size-5" />
            </Button>
          </SheetTrigger>
          <SheetContent side="right" className="w-full max-w-sm border-border bg-background">
            <SheetHeader className="px-6 pt-6">
              <SheetTitle className="font-display text-2xl tracking-[0.18em]">BARBEROS</SheetTitle>
              <SheetDescription>Premium barbershop · Jakarta</SheetDescription>
            </SheetHeader>
            <nav aria-label="Mobile" className="flex flex-col px-6">
              {[{ href: "/", label: "Home" }, ...publicNav].map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setOpen(false)}
                  aria-current={pathname === item.href ? "page" : undefined}
                  className="border-b border-border py-4 font-display text-3xl text-foreground/90 transition-colors hover:text-primary"
                >
                  {item.label}
                </Link>
              ))}
            </nav>
            <div className="mt-auto flex flex-col gap-3 p-6">
              <Button asChild size="lg">
                <Link href={BOOKING_HREF} onClick={() => setOpen(false)}>
                  Book a chair
                </Link>
              </Button>
              {me ? (
                <>
                  <Button asChild size="lg" variant="outline">
                    <Link href={me.home} onClick={() => setOpen(false)}>
                      {me.role === "CUSTOMER" ? "My appointments" : "Dashboard"}
                    </Link>
                  </Button>
                  <form action={logoutAction}>
                    <Button type="submit" size="lg" variant="ghost" className="w-full">
                      Sign out
                    </Button>
                  </form>
                </>
              ) : (
                <Button asChild size="lg" variant="outline">
                  <Link href="/login" onClick={() => setOpen(false)}>
                    Sign in
                  </Link>
                </Button>
              )}
            </div>
          </SheetContent>
        </Sheet>
      </div>
    </header>
  );
}
