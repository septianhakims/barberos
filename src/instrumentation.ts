import type { Instrumentation } from "next";

/**
 * Server error reporting (PRD §5 Observability). Writes one structured line per
 * unhandled server error. Deliberately omits headers (cookies), the query string
 * (reset tokens travel in it) and request bodies (passwords).
 */
export const onRequestError: Instrumentation.onRequestError = async (error, request, context) => {
  const err = error instanceof Error ? error : new Error(String(error));
  const digest = typeof error === "object" && error !== null && "digest" in error ? String(error.digest) : undefined;
  console.error(
    JSON.stringify({
      level: "error",
      at: new Date().toISOString(),
      digest,
      method: request.method,
      path: request.path.split("?")[0],
      route: context.routePath,
      type: context.routeType,
      name: err.name,
      message: err.message,
      stack: process.env.NODE_ENV === "production" ? err.stack?.split("\n").slice(0, 6).join("\n") : err.stack,
    }),
  );
};
