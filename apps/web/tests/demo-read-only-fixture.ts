import { DEMO_READ_ONLY_MESSAGE } from "@/lib/demo-read-only";

/** The API's refusal of a write by the public demo account (ADR 0012). */
export function demoReadOnlyResponse() {
  return {
    response: { status: 403, ok: false },
    error: {
      error: {
        code: "FORBIDDEN",
        message: DEMO_READ_ONLY_MESSAGE,
        details: { reason: "DEMO_READ_ONLY" },
      },
    },
  };
}
