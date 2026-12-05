"use client";

/**
 * Last-resort boundary for errors in the root layout. It replaces the whole
 * document, so it carries its own minimal styling (globals.css is not loaded).
 */
export default function GlobalError({ error, retry }: { error: unknown; retry: () => void }) {
  const digest = typeof error === "object" && error !== null && "digest" in error ? String(error.digest) : null;
  return (
    <html lang="en">
      <body
        style={{
          margin: 0,
          minHeight: "100vh",
          display: "grid",
          placeItems: "center",
          background: "#12100e",
          color: "#f3ede4",
          fontFamily: "system-ui, sans-serif",
          textAlign: "center",
        }}
      >
        <title>Something went wrong · BARBEROS</title>
        <main style={{ padding: 24, maxWidth: 480 }}>
          <p style={{ letterSpacing: "0.2em", fontSize: 12, textTransform: "uppercase", color: "#cfab72" }}>BARBEROS</p>
          <h1 style={{ fontSize: 32, margin: "16px 0" }}>Something went wrong.</h1>
          <p style={{ color: "#b5ab9c" }}>Please try again in a moment.</p>
          {digest && <p style={{ fontFamily: "monospace", fontSize: 12, color: "#b5ab9c" }}>Ref: {digest}</p>}
          <button
            onClick={retry}
            style={{ marginTop: 24, padding: "12px 24px", border: 0, borderRadius: 6, background: "#cfab72", color: "#12100e", fontSize: 15, cursor: "pointer" }}
          >
            Try again
          </button>
        </main>
      </body>
    </html>
  );
}
