"use client";

import { ErrorState } from "@/components/error-state";

export default function BarberError({ error, retry }: { error: unknown; retry: () => void }) {
  return <ErrorState error={error} retry={retry} homeHref="/barber/dashboard" homeLabel="Today" />;
}
