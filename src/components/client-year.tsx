"use client";

import { useEffect, useState } from "react";

/**
 * Renders the current year on the client only.
 *
 * Why a dedicated component:
 * - Calling `new Date().getFullYear()` directly inside any rendered JSX
 *   (Server Component or Client Component during SSR) puts a clock-skew
 *   value into the prerendered HTML. If the client crosses a year boundary
 *   relative to the server (different TZ, midnight on Dec 31, etc.),
 *   hydration fails with a text mismatch.
 * - This component renders an empty string on the server and on first
 *   client render, then fills in the year inside `useEffect`. Both
 *   server and client produce the same initial output, so hydration is
 *   deterministic. The year appears immediately after mount.
 */
export function ClientYear() {
  const [year, setYear] = useState<string>("");
  useEffect(() => setYear(String(new Date().getFullYear())), []);
  return <>{year}</>;
}
