"use client";

import { ErrorState } from "@/components/error-state";

export default function AccountError({ error, retry }: { error: unknown; retry: () => void }) {
  return <ErrorState error={error} retry={retry} homeHref="/account/appointments" homeLabel="My bookings" />;
}
