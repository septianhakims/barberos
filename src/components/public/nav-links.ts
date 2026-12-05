export const publicNav = [
  { href: "/services", label: "Services" },
  { href: "/barbers", label: "Barbers" },
  { href: "/gallery", label: "Gallery" },
  { href: "/about", label: "About" },
] as const;

/** Entry point of the booking flow (PRD §7). */
export const BOOKING_HREF = "/booking/service";
