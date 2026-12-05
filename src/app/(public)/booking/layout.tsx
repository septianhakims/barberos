import type { Metadata } from "next";

export const metadata: Metadata = {
  title: { template: "%s · Book · BARBEROS", default: "Book an appointment" },
  robots: { index: false, follow: false },
};

/** Booking flow shell (PRD §7: /booking/service → barber → schedule → confirmation). */
export default function BookingLayout({ children }: LayoutProps<"/booking">) {
  return (
    <div className="grain relative overflow-x-clip border-b border-border">
      <div
        aria-hidden
        className="pointer-events-none absolute -top-40 left-1/3 size-[32rem] rounded-full bg-primary/[0.07] blur-[140px]"
      />
      <div className="relative mx-auto max-w-6xl px-5 pt-28 pb-20 sm:px-8 lg:pt-32">{children}</div>
    </div>
  );
}
