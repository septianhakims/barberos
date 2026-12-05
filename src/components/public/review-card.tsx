import { Star } from "lucide-react";
import type { PublicReview } from "@/server/queries/public";
import { cn } from "@/lib/utils";

export function Stars({ rating, className }: { rating: number; className?: string }) {
  return (
    <span className={cn("inline-flex gap-0.5", className)} role="img" aria-label={`${rating} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((i) => (
        <Star
          key={i}
          aria-hidden
          className={cn("size-3.5", i <= Math.round(rating) ? "fill-primary text-primary" : "text-muted-foreground/40")}
        />
      ))}
    </span>
  );
}

export function ReviewCard({ review, className }: { review: PublicReview; className?: string }) {
  return (
    <figure data-reveal className={cn("flex h-full flex-col border border-border bg-card/50 p-7", className)}>
      <Stars rating={review.rating} />
      <blockquote className="mt-5 flex-1 font-display text-xl leading-snug text-foreground/90">
        &ldquo;{review.comment}&rdquo;
      </blockquote>
      <figcaption className="mt-6 flex items-center justify-between gap-4 border-t border-border pt-4 text-sm">
        <span className="text-foreground">{review.author}</span>
        <span className="text-right text-xs text-muted-foreground">
          {review.serviceName ? `${review.serviceName} · ` : ""}with {review.barberName.split(" ")[0]}
        </span>
      </figcaption>
    </figure>
  );
}
