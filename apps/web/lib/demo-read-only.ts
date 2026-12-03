/**
 * The public demo account's read-only refusal (ADR 0012, docs/deployment.md
 * §13): every write except planning answers `403 FORBIDDEN` with
 * `details.reason = "DEMO_READ_ONLY"`. Write actions check this before their
 * own generic error, so a demo visitor learns why nothing changed.
 */

/** The API's text, used when its envelope carries no message of its own. */
export const DEMO_READ_ONLY_MESSAGE = "The public demo is read-only. You can still plan trips.";

/**
 * The API's message when `status` and the error envelope `body` are the demo's
 * read-only refusal, or `null` for any other response.
 */
export function demoReadOnlyMessage(status: number, body: unknown): string | null {
  if (status !== 403 || !body || typeof body !== "object") return null;
  const error = (body as { error?: unknown }).error;
  if (!error || typeof error !== "object") return null;
  const { details, message } = error as { details?: unknown; message?: unknown };
  if (!details || typeof details !== "object" || Array.isArray(details)) return null;
  if ((details as Record<string, unknown>).reason !== "DEMO_READ_ONLY") return null;
  return typeof message === "string" && message.trim() ? message : DEMO_READ_ONLY_MESSAGE;
}
