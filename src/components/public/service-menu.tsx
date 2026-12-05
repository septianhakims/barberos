import { formatDuration, formatRupiah } from "@/lib/format";
import type { PublicService, ServiceMenuGroup } from "@/server/queries/public";
import { cn } from "@/lib/utils";

/**
 * Price list styled like a printed barbershop menu: name, dotted leader, price.
 * Server component; wrap in <Reveal> for entrance motion (items carry data-reveal).
 */
export function ServiceMenu({ groups, className }: { groups: ServiceMenuGroup[]; className?: string }) {
  if (groups.length === 0) {
    return (
      <p className="border border-dashed border-border p-10 text-center text-muted-foreground">
        Our service menu is being updated. Please check back shortly.
      </p>
    );
  }

  return (
    <div className={cn("grid gap-x-16 gap-y-14 md:grid-cols-2", className)}>
      {groups.map((group) => (
        <section key={group.id} aria-labelledby={`cat-${group.slug}`}>
          <h3
            id={`cat-${group.slug}`}
            data-reveal
            className="flex items-baseline justify-between border-b border-border pb-3 font-display text-2xl"
          >
            {group.name}
            <span className="font-mono text-xs text-muted-foreground">
              {String(group.services.length).padStart(2, "0")}
            </span>
          </h3>
          <ul className="mt-2">
            {group.services.map((service) => (
              <ServiceRow key={service.id} service={service} />
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

function ServiceRow({ service }: { service: PublicService }) {
  return (
    <li data-reveal className="group border-b border-border/60 py-5 last:border-b-0">
      <div className="flex items-baseline gap-3">
        <span className="text-lg text-foreground transition-colors group-hover:text-primary">
          {service.name}
          {service.isFeatured && (
            <span className="ml-2 align-middle text-[0.6rem] tracking-[0.25em] text-primary uppercase">
              Signature
            </span>
          )}
        </span>
        <span aria-hidden className="mb-1 flex-1 border-b border-dotted border-muted-foreground/40" />
        <span className="font-display text-lg text-foreground tabular-nums">{formatRupiah(service.price)}</span>
      </div>
      <div className="mt-1.5 flex gap-4 text-sm text-muted-foreground">
        <span className="shrink-0 font-mono text-xs leading-5">{formatDuration(service.durationMinutes)}</span>
        {service.description && <p className="leading-5">{service.description}</p>}
      </div>
    </li>
  );
}
