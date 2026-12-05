/** Title block shared by the booking steps. */
export function BookingHeading({ eyebrow, title, description }: { eyebrow: string; title: string; description?: React.ReactNode }) {
  return (
    <header className="mt-10 mb-10">
      <p className="eyebrow flex items-center gap-3">
        <span aria-hidden className="inline-block h-px w-8 bg-primary" />
        {eyebrow}
      </p>
      <h1 className="mt-4 font-display text-4xl leading-tight sm:text-5xl">{title}</h1>
      {description && <p className="mt-3 max-w-2xl text-muted-foreground">{description}</p>}
    </header>
  );
}
