export function AuthHeading({ eyebrow, title, description }: { eyebrow: string; title: string; description?: React.ReactNode }) {
  return (
    <div className="mb-8">
      <p className="eyebrow">{eyebrow}</p>
      <h1 className="mt-4 font-display text-4xl sm:text-5xl">{title}</h1>
      {description && <p className="mt-3 text-muted-foreground">{description}</p>}
    </div>
  );
}
