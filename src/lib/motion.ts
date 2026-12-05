import type { CSSProperties } from "react";

/** Inline style for the CSS `.intro` entrance (globals.css): delay in milliseconds. */
export function introDelay(ms: number): CSSProperties {
  return { "--intro-delay": `${ms}ms` } as CSSProperties;
}
