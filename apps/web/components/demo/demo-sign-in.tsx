"use client";

import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

import { DemoOpenStatus, demoButtonLabel } from "./demo-open-status";
import { useOpenDemo } from "./use-open-demo";

/**
 * "Explore the demo" under the sign-in and sign-up forms (P6-F2; moved below
 * the form and restyled as a dashed callout in P7-F2). Signs in
 * to the shared demo account, whose credentials are public on purpose: the
 * API only ever serves it simulated data and refuses its writes, except
 * trip planning. It starts waking the API when the page loads and offers the
 * static sample trip if the demo is slow to open (P7-F16).
 */
export function DemoSignIn({
  email,
  password,
  variant = "callout",
}: {
  email: string;
  password: string;
  /**
   * `callout` (default): the dashed box with a heading and an outline
   * button. `link`: one text button for under the sign-in heading, with any
   * status on a single line below it (P7-F16).
   */
  variant?: "callout" | "link";
}) {
  const { phase, error, open } = useOpenDemo({ email, password });
  const busy = phase === "opening" || phase === "slow";

  if (variant === "link") {
    return (
      <div className="space-y-1">
        <button
          type="button"
          onClick={open}
          disabled={busy}
          className="link text-sm font-medium disabled:cursor-wait disabled:opacity-70"
        >
          {demoButtonLabel(phase, "Explore the demo without an account")}
        </button>
        <DemoOpenStatus phase={phase} error={error} compact />
      </div>
    );
  }

  return (
    <section
      aria-labelledby="demo-sign-in-title"
      className="space-y-3 rounded-lg border border-dashed border-border bg-muted/50 p-4 text-center"
    >
      <div className="space-y-1">
        <h2 id="demo-sign-in-title" className="text-sm font-semibold">
          Just looking around?
        </h2>
        <p className="text-sm text-muted-foreground">
          Explore a shared demo account with a simulated car, its trips and
          analytics. No sign-up or real vehicle needed.
        </p>
      </div>
      <button
        type="button"
        onClick={open}
        disabled={busy}
        className={cn(buttonVariants({ variant: "outline" }), "w-full")}
      >
        {demoButtonLabel(phase, "Explore the demo")}
      </button>
      <DemoOpenStatus phase={phase} error={error} />
    </section>
  );
}
