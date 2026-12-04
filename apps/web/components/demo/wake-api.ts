import { env } from "@/lib/env";

/**
 * Wakes the API before the demo opens (P7-F16).
 *
 * The API runs on Render's free plan, which stops it after 15 idle minutes;
 * the next request waits for a cold start (27 s measured, "about a minute"
 * per Render). If the Dashboard is what wakes it, the Vercel function
 * rendering /dashboard waits on the API the whole time, and a slow enough
 * start ends in a 504. So the demo buttons call `wakeApi()` as soon as they
 * mount, and wait for it again before navigating: the browser, not a
 * server function, sits through the cold start.
 *
 * `GET /health` is free (no database, no auth) and the API's CORS list has
 * the web origin, so the browser can read the status. Only a readable 2xx
 * counts as awake: a gateway 502/503 during a start (often without CORS
 * headers) or a missing CORS entry stays "not awake", and the demo button's
 * slow and timeout states take over.
 */

/** Render stops the API after 15 idle minutes; trust a wake for 10. */
export const AWAKE_FOR_MS = 10 * 60_000;
/** Pause between health checks after one fails fast. */
export const RETRY_DELAY_MS = 2_000;

let awakeAt = 0;
let pending: Promise<void> | null = null;

/**
 * Resolves once `GET /health` answers 2xx. Shares one check between callers
 * and skips it if the API answered in the last `AWAKE_FOR_MS`. Never
 * rejects on its own: callers race it against their own deadline.
 */
export function wakeApi(): Promise<void> {
  if (Date.now() - awakeAt < AWAKE_FOR_MS) return Promise.resolve();
  pending ??= untilHealthy().then(() => {
    awakeAt = Date.now();
    pending = null;
  });
  return pending;
}

async function untilHealthy(): Promise<void> {
  const url = `${env.apiBaseUrl}/health`;
  for (;;) {
    if (await answers(url)) return;
    await new Promise((resolve) => setTimeout(resolve, RETRY_DELAY_MS));
  }
}

/**
 * Whether the API answered 2xx with a readable response. Render holds the
 * request during a cold start. A network error or a CORS refusal (an
 * unreadable response) means "not yet": try again shortly.
 */
async function answers(url: string): Promise<boolean> {
  try {
    const res = await fetch(url, { cache: "no-store" });
    return res.ok && res.type !== "opaque";
  } catch {
    return false;
  }
}

/** Test hook: forget any earlier wake. */
export function resetWakeApiForTests() {
  awakeAt = 0;
  pending = null;
}
