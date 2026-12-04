"use client";

import { DemoOpenStatus, demoButtonLabel } from "@/components/demo/demo-open-status";
import { useOpenDemo } from "@/components/demo/use-open-demo";
import { Button } from "@/components/ui/button";

/**
 * "Get a demo" on the landing page (P7-D7). Signs in to the shared demo
 * account, the same way "Explore the demo" does on the sign-in page
 * (P6-F2, ADR 0012): its credentials are public on purpose, and the API only
 * serves it simulated data. It starts waking the API when the page loads and
 * offers the static sample trip if the demo is slow to open (P7-F16).
 */
export function DemoButton({
  email,
  password,
  offerSampleTrip = true,
}: {
  email: string;
  password: string;
  /** False on the sample trip page itself. */
  offerSampleTrip?: boolean;
}) {
  const { phase, error, open } = useOpenDemo({ email, password });
  const busy = phase === "opening" || phase === "slow";

  return (
    <>
      <Button
        type="button"
        variant="outline"
        size="lg"
        onClick={open}
        disabled={busy}
      >
        {demoButtonLabel(phase, "Get a demo")}
      </Button>
      <DemoOpenStatus
        phase={phase}
        error={error}
        offerSampleTrip={offerSampleTrip}
        className="basis-full text-center"
      />
    </>
  );
}
