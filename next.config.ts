import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Cache Components is intentionally disabled for the MVP: almost every
  // non-marketing route is session- or availability-dependent and must render
  // fresh per request. See docs/ARCHITECTURE.md ("Rendering strategy").
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  images: {
    remotePatterns: [
      // Free, key-less image CDN used for development imagery (gallery, barbers).
      { protocol: "https", hostname: "images.unsplash.com" },
    ],
  },
  poweredByHeader: false,
  async headers() {
    // Baseline hardening. A full script-src CSP needs per-request nonces (which
    // would make every page dynamic), so only the directives that are safe with
    // static rendering are set here.
    const security = [
      { key: "X-Content-Type-Options", value: "nosniff" },
      { key: "X-Frame-Options", value: "DENY" },
      { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
      { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=()" },
      { key: "Content-Security-Policy", value: "frame-ancestors 'none'; base-uri 'self'; form-action 'self'; object-src 'none'" },
      ...(process.env.NODE_ENV === "production"
        ? [{ key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" }]
        : []),
    ];
    return [{ source: "/:path*", headers: security }];
  },
  logging: {
    // Next.js 16 logs Server Function arguments in development by default, which
    // would print passwords from the auth forms to the terminal. Keep it off.
    serverFunctions: false,
  },
};

export default nextConfig;
