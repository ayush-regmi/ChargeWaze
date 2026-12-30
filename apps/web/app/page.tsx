import type { Metadata } from "next";

import { CarCard } from "@/components/landing/car-card";
import { Features } from "@/components/landing/features";
import { LandingHeader } from "@/components/landing/header";
import { Hero } from "@/components/landing/hero";
import { JoinSection, LandingFooter } from "@/components/landing/join";
import { Showcase } from "@/components/landing/showcase";
import { env } from "@/lib/env";

export const metadata: Metadata = {
  // Absolute: the root layout's " · ChargeWaze" template would repeat the name.
  title: { absolute: "ChargeWaze: plan EV trips around real charging" },
  description:
    "ChargeWaze reads your car's battery, finds chargers that fit it, and plans charging stops based on its estimated energy use and the battery reserve you set.",
};

/**
 * Public landing page (P7-F1, P7-D7; v2 P7-F14). Static: it never reads the session.
 * Its sign-in link sends a signed-in visitor on to /dashboard
 * (proxy.ts).
 */
export default function LandingPage() {
  return (
    <div className="bg-grid flex min-h-full flex-col">
      <LandingHeader />
      <main className="flex-1">
        <Hero demo={env.demoCredentials} />
        <CarCard />
        <section
          aria-label="A look at the app"
          className="border-y border-border bg-muted/50 px-4 py-12 sm:px-6 sm:py-16"
        >
          <div className="mx-auto max-w-6xl">
            <Showcase />
          </div>
        </section>
        <Features />
        <JoinSection />
      </main>
      <LandingFooter />
    </div>
  );
}
