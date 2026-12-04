import Link from "next/link";
import { ArrowUpRight } from "lucide-react";

import { LogoMark } from "@/components/brand/logo";
import { buttonVariants } from "@/components/ui/button";

import { DemoButton } from "./demo-button";
import { GITHUB_REPO_URL } from "./links";

/**
 * Title, logo and the two calls to action (P7-D7): "Start for free" goes to
 * sign-up, "Get a demo" signs in to the shared demo account. Without demo
 * credentials (local dev, tests) the demo button isn't shown.
 */
export function Hero({
  demo,
}: {
  demo: { email: string; password: string } | null;
}) {
  return (
    <section className="mx-auto flex max-w-3xl flex-col items-center px-4 pt-14 pb-12 text-center sm:pt-20 sm:pb-16">
      <a
        href={GITHUB_REPO_URL}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex items-center divide-x divide-border rounded-full border border-border bg-background text-xs sm:text-sm"
      >
        <span className="px-3 py-1.5 font-medium">Open source, in development</span>
        <span className="inline-flex items-center gap-1 px-3 py-1.5 text-muted-foreground">
          View the code
          <ArrowUpRight aria-hidden className="size-3.5" />
        </span>
      </a>
      <LogoMark className="mt-10 size-14 rounded-2xl [&_svg]:size-7" />
      <h1 className="mt-6 text-4xl font-semibold tracking-tight text-balance sm:text-6xl">
        Plan EV trips around real charging
      </h1>
      <p className="mt-5 max-w-2xl text-base text-pretty text-muted-foreground sm:text-lg">
        ChargeWaze reads your car&apos;s battery, finds chargers that fit it, and
        plans the fastest route that never drops below your reserve. After you
        drive, it compares the plan with what the car reported.
      </p>
      <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
        <Link href="/sign-up" className={buttonVariants({ size: "lg" })}>
          Start for free
        </Link>
        {demo && <DemoButton email={demo.email} password={demo.password} />}
      </div>
      <p className="mt-4 text-xs text-muted-foreground">
        Real-car accounts are invite-only while ChargeWaze is in development. The
        demo, with a simulated car, is open to everyone.
      </p>
    </section>
  );
}
