import Link from "next/link";

import { cn } from "@/lib/utils";

import type { DemoOpenPhase } from "./use-open-demo";

/** The public, static sample trip (P7-F16). Works while the API sleeps. */
export const SAMPLE_TRIP_HREF = "/sample-trip";

/** The demo button's label for each phase. */
export function demoButtonLabel(phase: DemoOpenPhase, idle: string) {
  if (phase === "opening" || phase === "slow") return "Opening the demo…";
  if (phase === "timeout" || phase === "error") return "Try again";
  return idle;
}

/**
 * What the demo buttons say while the demo is slow to open or fails
 * (P7-F16). The button itself turns into "Try again"; this adds the message
 * and the way out, "View sample trip".
 */
export function DemoOpenStatus({
  phase,
  error,
  offerSampleTrip = true,
  compact = false,
  className,
}: {
  phase: DemoOpenPhase;
  error: string | null;
  /** False where the page already links the sample trip, or is it. */
  offerSampleTrip?: boolean;
  /** One short line, for the link-style demo button. */
  compact?: boolean;
  className?: string;
}) {
  const sampleTrip = (
    <Link href={SAMPLE_TRIP_HREF} className="link font-medium">
      View sample trip
    </Link>
  );

  const failure =
    phase === "timeout"
      ? "The demo took too long to open."
      : error
        ? `The demo couldn't open: ${error}`
        : "The demo couldn't open.";

  if (compact && phase === "slow") {
    return (
      <p role="status" className={cn("text-xs text-muted-foreground", className)}>
        Still opening: the server is waking up.
        {offerSampleTrip && <> {sampleTrip}</>}
      </p>
    );
  }
  if (compact && (phase === "timeout" || phase === "error")) {
    return (
      <p role="alert" className={cn("text-xs text-destructive", className)}>
        {failure}
        {offerSampleTrip && <> {sampleTrip}</>}
      </p>
    );
  }

  if (phase === "slow") {
    return (
      <p role="status" className={cn("text-sm text-muted-foreground", className)}>
        Still opening: the demo server sleeps when nobody&apos;s using it and
        takes up to a minute to wake.{" "}
        {offerSampleTrip ? <>Wait here, or {sampleTrip}.</> : "Hang on."}
      </p>
    );
  }
  if (phase === "timeout" || phase === "error") {
    return (
      <div role="alert" className={cn("space-y-1 text-sm", className)}>
        <p className="font-medium text-destructive">{failure}</p>
        {offerSampleTrip && (
          <p className="text-muted-foreground">Try again, or {sampleTrip}.</p>
        )}
      </div>
    );
  }
  // Keeps the live region mounted so screen readers announce changes.
  return <p role="status" className="sr-only" />;
}
