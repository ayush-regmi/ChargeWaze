import { describe, expect, it } from "vitest";

import { DEMO_READ_ONLY_MESSAGE, demoReadOnlyMessage } from "@/lib/demo-read-only";

function envelope(details: unknown, ...message: unknown[]) {
  return {
    error: { code: "FORBIDDEN", message: message.length ? message[0] : "From the API.", details },
  };
}

describe("demoReadOnlyMessage", () => {
  it("returns the API's message for the demo's read-only 403", () => {
    expect(demoReadOnlyMessage(403, envelope({ reason: "DEMO_READ_ONLY" }))).toBe(
      "From the API.",
    );
  });

  it.each([undefined, null, "", "   ", 42])(
    "falls back to the known text when the message is %j",
    (message) => {
      expect(demoReadOnlyMessage(403, envelope({ reason: "DEMO_READ_ONLY" }, message))).toBe(
        DEMO_READ_ONLY_MESSAGE,
      );
    },
  );

  it.each([
    ["another status", 401, envelope({ reason: "DEMO_READ_ONLY" })],
    ["another 403 reason", 403, envelope({ reason: "LIVE_ACCESS_RESTRICTED" })],
    ["no details", 403, envelope(undefined)],
    ["array details", 403, envelope(["DEMO_READ_ONLY"])],
    ["no envelope", 403, undefined],
    ["a non-object body", 403, "DEMO_READ_ONLY"],
    ["a non-object error", 403, { error: "DEMO_READ_ONLY" }],
  ])("returns null for %s", (_label, status, body) => {
    expect(demoReadOnlyMessage(status, body)).toBeNull();
  });
});
