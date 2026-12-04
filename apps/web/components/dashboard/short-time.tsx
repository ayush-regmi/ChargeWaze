"use client";

import { useSyncExternalStore } from "react";

import { formatUtc } from "@/components/garage/local-time";

function sameLocalDay(a: Date, b: Date): boolean {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

type ShortParts = { date: string | null; time: string };

/**
 * The pieces of a compact local time: the date ("Dec 3", with the year only
 * when it isn't the current one) and the time ("6:00 PM"). With `sameDayAs`,
 * a time on that same local day has no date.
 */
function shortParts(
  d: Date,
  { sameDayAs, now = Date.now() }: { sameDayAs?: string; now?: number },
): ShortParts {
  const time = d.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
  if (sameDayAs) {
    const ref = new Date(sameDayAs);
    if (!Number.isNaN(ref.getTime()) && sameLocalDay(d, ref)) return { date: null, time };
  }
  const date = d.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    ...(d.getFullYear() === new Date(now).getFullYear() ? {} : { year: "numeric" }),
  });
  return { date, time };
}

/**
 * A compact local time for the Dashboard: "Dec 3, 6:00 PM". With `sameDayAs`,
 * a time on that same local day is just "5:31 PM".
 */
export function formatShortTime(
  iso: string,
  options: { sameDayAs?: string; now?: number } = {},
): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  const { date, time } = shortParts(d, options);
  return date ? `${date}, ${time}` : time;
}

/** The exact local date and time, to the second: "Dec 3, 2026, 6:00:12 PM". */
export function formatExactTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString(undefined, { dateStyle: "medium", timeStyle: "medium" });
}

/**
 * "Charging status updated at 5:31 PM": when a reading was taken, for one
 * that's older than the latest update (`isOlderThanUpdate`). A reading from
 * an earlier day keeps its date: "Range updated Dec 2, 5:31 PM". With no
 * label it's just "updated at 5:31 PM", to follow an inline value.
 */
export function signalUpdatedText(
  label: string,
  iso: string,
  latest: string,
  now?: number,
): string {
  const prefix = label ? `${label} updated` : "updated";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return `${prefix} ${iso}`;
  const { date, time } = shortParts(d, { sameDayAs: latest, now });
  return date ? `${prefix} ${date}, ${time}` : `${prefix} at ${time}`;
}

const subscribe = () => () => {};

/**
 * Local time on the client. The server doesn't know the viewer's time zone,
 * so the server render (and hydration) shows UTC, like `LocalTime`.
 */
function useLocalText(local: () => string, server: () => string): string {
  return useSyncExternalStore(subscribe, local, server);
}

export function ShortTime({ iso }: { iso: string }) {
  const text = useLocalText(() => formatShortTime(iso), () => formatUtc(iso));
  return <time dateTime={iso}>{text}</time>;
}

export function ExactTime({ iso }: { iso: string }) {
  const text = useLocalText(() => formatExactTime(iso), () => formatUtc(iso));
  return <time dateTime={iso}>{text}</time>;
}

export function SignalUpdatedAt({
  label,
  iso,
  latest,
}: {
  label: string;
  iso: string;
  latest: string;
}) {
  const text = useLocalText(
    () => signalUpdatedText(label, iso, latest),
    () => `${label ? `${label} updated` : "updated"} ${formatUtc(iso)}`,
  );
  return (
    <time dateTime={iso} data-testid="signal-updated-at">
      {text}
    </time>
  );
}
