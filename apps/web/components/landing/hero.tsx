import Link from "next/link";

import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";

import { DemoButton } from "./demo-button";
import { ExampleTrip } from "./example-trip";

/**
 * Title, the two calls to action (P7-D7) and an example planner result
 * (P7-F14): "Start for free" goes to sign-up, "Get a demo" signs in to the
 * shared demo account. Without demo credentials (local dev, tests) the demo
 * button isn't shown. The header already has the logo and the source link,
 * so the hero repeats neither.
 */
export function Hero({
  demo,
}: {
  demo: { email: string; password: string } | null;
}) {
  return (
    <section className="mx-auto flex max-w-3xl flex-col items-center px-4 pt-10 pb-12 text-center sm:pt-14 sm:pb-16">
      <h1 className="text-4xl font-semibold tracking-tight text-balance sm:text-6xl">
        Know where to charge on your next EV trip.
      </h1>
      <p className="mt-5 max-w-2xl text-base text-pretty text-muted-foreground sm:text-lg">
        ChargeWaze reads your car&apos;s battery, finds chargers that fit it,
        and plans stops so you never drop below your reserve. After the drive,
        it shows how much energy the trip used.
      </p>
      <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
        <Link href="/sign-up" className={buttonVariants({ size: "lg" })}>
          Start for free
        </Link>
        {demo && <DemoButton email={demo.email} password={demo.password} />}
      </div>
      <p className="mt-4 flex flex-wrap items-center justify-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
        <Badge tone="outline">Open source, in development</Badge>
        <span>
          Real-car accounts are invite-only for now. The demo, with a simulated
          car, is open to everyone.
        </span>
      </p>
      <div className="mt-8 flex w-full justify-center">
        <ExampleTrip />
      </div>
    </section>
  );
}
