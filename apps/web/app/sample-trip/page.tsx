import type { Metadata } from "next";
import Link from "next/link";

import { Logo } from "@/components/brand/logo";
import { SAMPLE_TRIP } from "@/components/demo/sample-trip";
import { SampleTripView } from "@/components/demo/sample-trip-view";
import { DemoButton } from "@/components/landing/demo-button";
import { buttonVariants } from "@/components/ui/button";
import { env } from "@/lib/env";

export const metadata: Metadata = {
  title: "Sample trip",
  description:
    "A ChargeWaze trip plan from the public demo: the route, its charging stops and the battery on arrival.",
};

/**
 * Public sample trip (P7-F16): where "View sample trip" goes when the demo
 * is slow to open. Static and signed out (proxy.ts lets it through): it
 * renders a checked-in snapshot and never calls the API, so it works while
 * the API sleeps.
 */
export default function SampleTripPage() {
  const trip = SAMPLE_TRIP;
  const demo = env.demoCredentials;
  return (
    <div className="bg-grid flex min-h-full flex-col">
      <header className="border-b border-border bg-background/80 backdrop-blur">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
          <Link href="/" aria-label="ChargeWaze home" className="shrink-0">
            <Logo className="text-base" />
          </Link>
          <Link href="/sign-in" className={buttonVariants({ variant: "outline", size: "sm" })}>
            Sign in
          </Link>
        </div>
      </header>
      <main className="mx-auto w-full max-w-6xl flex-1 space-y-8 px-4 py-10 sm:px-6">
        <div className="max-w-2xl space-y-2">
          <p className="text-sm font-medium text-primary">Sample trip</p>
          <h1 className="text-2xl font-semibold tracking-tight text-balance sm:text-3xl">
            {trip.origin} to {trip.destination}
          </h1>
          <p className="text-pretty text-muted-foreground">
            A plan the public demo made for its {trip.vehicle}: the fastest
            route with charging stops that keep the estimated battery above its
            reserve. This page is a saved copy, so it opens even while the demo
            server is asleep.
          </p>
        </div>
        <SampleTripView trip={trip} />
        {demo && (
          <section
            aria-label="The live demo"
            className="flex flex-wrap items-center gap-3 border-t border-border pt-6"
          >
            <p className="text-sm text-muted-foreground">
              Want to plan your own? The live demo has the car, its drives and analytics.
            </p>
            <DemoButton email={demo.email} password={demo.password} offerSampleTrip={false} />
          </section>
        )}
      </main>
    </div>
  );
}
