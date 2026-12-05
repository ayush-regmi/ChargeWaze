import { describe, expect, it } from "vitest";

import {
  formatExactTime,
  formatShortTime,
  signalUpdatedText,
} from "@/components/dashboard/short-time";

// Built in local time, so the "same day" checks hold in any time zone.
const local = (y: number, mo: number, d: number, h: number, mi: number, s = 0) =>
  new Date(y, mo, d, h, mi, s).toISOString();
const timeOf = (iso: string) =>
  new Date(iso).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
const dateOf = (iso: string, withYear = false) =>
  new Date(iso).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    ...(withYear ? { year: "numeric" } : {}),
  });

const now = new Date(2026, 11, 4, 9, 0).getTime();
const latest = local(2026, 11, 3, 18, 0);

describe("formatShortTime", () => {
  it("shows the date and time, without the current year", () => {
    expect(formatShortTime(latest, { now })).toBe(`${dateOf(latest)}, ${timeOf(latest)}`);
  });

  it("adds the year when it isn't the current one", () => {
    const old = local(2025, 11, 3, 18, 0);
    expect(formatShortTime(old, { now })).toBe(`${dateOf(old, true)}, ${timeOf(old)}`);
  });

  it("drops the date on the same local day as the reference", () => {
    const earlier = local(2026, 11, 3, 17, 31);
    expect(formatShortTime(earlier, { sameDayAs: latest, now })).toBe(timeOf(earlier));
  });

  it("returns the input for a bad timestamp", () => {
    expect(formatShortTime("nope")).toBe("nope");
    expect(formatExactTime("nope")).toBe("nope");
  });
});

describe("signalUpdatedText", () => {
  it("says 'updated at' a time on the same day", () => {
    const at = local(2026, 11, 3, 17, 31);
    expect(signalUpdatedText("Charging status", at, latest, now)).toBe(
      `Charging status updated at ${timeOf(at)}`,
    );
  });

  it("keeps the date for an earlier day", () => {
    const at = local(2026, 11, 2, 17, 31);
    expect(signalUpdatedText("Range", at, latest, now)).toBe(
      `Range updated ${dateOf(at)}, ${timeOf(at)}`,
    );
  });

  it("works without a label, after an inline value", () => {
    const at = local(2026, 11, 3, 17, 31);
    expect(signalUpdatedText("", at, latest, now)).toBe(`updated at ${timeOf(at)}`);
  });
});

describe("formatExactTime", () => {
  it("includes the seconds", () => {
    const at = local(2026, 11, 3, 18, 0, 12);
    expect(formatExactTime(at)).toBe(
      new Date(at).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "medium" }),
    );
  });
});
