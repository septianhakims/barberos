import { introDelay } from "@/lib/motion";

/** Title block for inner public pages. CSS entrance (`.intro`), so it never waits for JS. */
export function PageHeader({
  eyebrow,
  title,
  description,
}: {
  eyebrow: string;
  title: React.ReactNode;
  description?: React.ReactNode;
}) {
  return (
    <header className="grain relative overflow-hidden border-b border-border">
      <div
        aria-hidden
        className="pointer-events-none absolute -top-32 right-0 size-[30rem] rounded-full bg-primary/10 blur-[120px]"
      />
      <div className="mx-auto max-w-7xl px-5 pt-40 pb-16 sm:px-8 lg:pt-48 lg:pb-20">
        <p className="intro eyebrow flex items-center gap-3">
          <span aria-hidden className="inline-block h-px w-8 bg-primary" />
          {eyebrow}
        </p>
        <h1
          style={introDelay(80)}
          className="intro mt-6 max-w-4xl font-display text-5xl leading-[0.98] tracking-[-0.015em] text-balance sm:text-7xl lg:text-8xl"
        >
          {title}
        </h1>
        {description && (
          <p className="intro mt-8 max-w-xl text-lg leading-relaxed text-muted-foreground" style={introDelay(160)}>
            {description}
          </p>
        )}
      </div>
    </header>
  );
}
