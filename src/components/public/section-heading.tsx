import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { cn } from "@/lib/utils";

type SectionHeadingProps = {
  eyebrow: string;
  title: React.ReactNode;
  description?: React.ReactNode;
  link?: { href: string; label: string };
  align?: "left" | "center";
  className?: string;
  /** Heading level; pages use h1 for their own title. */
  as?: "h1" | "h2";
};

/** Section title block. Children carry data-reveal so a parent <Reveal> can stagger them. */
export function SectionHeading({
  eyebrow,
  title,
  description,
  link,
  align = "left",
  className,
  as: Heading = "h2",
}: SectionHeadingProps) {
  return (
    <div
      className={cn(
        "flex flex-col gap-6 md:flex-row md:items-end md:justify-between",
        align === "center" && "items-center text-center md:flex-col md:items-center",
        className,
      )}
    >
      <div className={cn("max-w-2xl", align === "center" && "mx-auto")}>
        <p data-reveal className={cn("eyebrow flex items-center gap-3", align === "center" && "justify-center")}>
          <span aria-hidden className="inline-block h-px w-8 bg-primary" />
          {eyebrow}
        </p>
        <Heading
          data-reveal
          className="mt-5 font-display text-4xl leading-[1.02] tracking-[-0.01em] text-balance sm:text-5xl lg:text-6xl"
        >
          {title}
        </Heading>
        {description && (
          <p data-reveal className="mt-5 max-w-xl text-base leading-relaxed text-muted-foreground">
            {description}
          </p>
        )}
      </div>
      {link && (
        <Link
          data-reveal
          href={link.href}
          className="group inline-flex shrink-0 items-center gap-2 text-sm tracking-[0.15em] text-foreground uppercase transition-colors hover:text-primary"
        >
          {link.label}
          <ArrowUpRight className="size-4 transition-transform duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
        </Link>
      )}
    </div>
  );
}
