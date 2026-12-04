import Link from "next/link";

import type { ObservationFilter } from "@/components/trips/observation-list";

/**
 * Query helpers shared by the two trip lists (Saved plans, Drive history).
 */

// The API's cursor is opaque base64url (api-contracts §3.8, max 512 chars).
// Anything else is dropped instead of being echoed back to the API.
const CURSOR_RE = /^[A-Za-z0-9_=-]{1,512}$/;

export type RawParams = Record<string, string | string[] | undefined>;

/** The single string value of `key`, or null when it's missing or repeated. */
export function one(params: RawParams, key: string): string | null {
  const v = params[key];
  return typeof v === "string" ? v : null;
}

/** The `cursor` query value when it looks like one of the API's cursors. */
export function cursorParam(params: RawParams): string | null {
  const raw = one(params, "cursor");
  return raw && CURSOR_RE.test(raw) ? raw : null;
}

/** Shown when the API rejects a stale cursor (422). */
export function ExpiredPage({ href }: { href: string }) {
  return (
    <p role="alert" className="text-sm text-foreground">
      That page link has expired.{" "}
      <Link href={href} className="link">
        Go to the first page
      </Link>
      .
    </p>
  );
}

/**
 * `/trips/history` URLs (Drive history). Analytics and plan pages link to the
 * needs-review one.
 */
export function historyHref(filter: ObservationFilter, cursor: string | null = null): string {
  const q = new URLSearchParams();
  if (filter === "needs_review") q.set("review", "needs_review");
  if (cursor) q.set("cursor", cursor);
  const query = q.toString();
  return query ? `/trips/history?${query}` : "/trips/history";
}
