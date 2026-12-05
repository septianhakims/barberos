"use client";

import { useEffect, useState } from "react";
import { getOpenState, type OpeningHoursRow, type OpenState } from "@/lib/hours";
import { cn } from "@/lib/utils";

/**
 * Live "Open now · until 21:00" badge. Computed in the browser so it stays
 * correct even when the surrounding page is served from cache; refreshes every
 * minute.
 */
export function OpenStatus({ hours, className }: { hours: OpeningHoursRow[]; className?: string }) {
  const [state, setState] = useState<OpenState | null>(null);

  useEffect(() => {
    const update = () => setState(getOpenState(hours));
    update();
    const id = window.setInterval(update, 60_000);
    return () => window.clearInterval(id);
  }, [hours]);

  if (!state) {
    // Server render / pre-hydration: neutral placeholder of similar width.
    return <span className={cn("inline-flex items-center gap-2 text-muted-foreground", className)}>Opening hours</span>;
  }

  return (
    <span className={cn("inline-flex items-center gap-2", className)}>
      <span
        aria-hidden
        className={cn(
          "size-1.5 rounded-full",
          state.open ? "bg-success shadow-[0_0_0_3px] shadow-success/20" : "bg-muted-foreground/60",
        )}
      />
      {state.open ? (
        <span>
          Open now <span className="text-muted-foreground">· until {state.closesAt}</span>
        </span>
      ) : state.nextOpen ? (
        <span>
          Closed <span className="text-muted-foreground">· opens {state.nextOpen.day} {state.nextOpen.at}</span>
        </span>
      ) : (
        <span>Temporarily closed</span>
      )}
    </span>
  );
}
