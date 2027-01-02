import { BatteryCharging, ChartColumn, PlugZap, Route } from "lucide-react";

import { cn } from "@/lib/utils";

const FEATURES = [
  {
    icon: Route,
    tone: "bg-primary/10 text-primary",
    title: "Plan charging stops",
    body: "Pick a destination and get the fastest stops, based on your car's estimated energy use and the battery reserve you set.",
  },
  {
    icon: BatteryCharging,
    tone: "bg-success/10 text-success",
    title: "Check your battery and range",
    body: "See your car's battery, range and charging state, with the time each reading was taken.",
  },
  {
    icon: PlugZap,
    tone: "bg-success/10 text-success",
    title: "Find chargers that fit your car",
    body: "Chargers across the US and Canada, filtered to your car's plug and the charging speed you want.",
  },
  {
    icon: ChartColumn,
    tone: "bg-info/10 text-info",
    title: "Compare a plan with your drive",
    body: "After a trip, see how much energy it used next to what the plan expected.",
  },
] as const;

/** What the app does, in plain words, then where its data comes from. */
export function Features() {
  return (
    <section aria-labelledby="features-title" className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-24">
      <h2 id="features-title" className="text-center text-2xl font-semibold tracking-tight sm:text-3xl">
        Before, during and after the drive
      </h2>
      <ul className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {FEATURES.map((f) => (
          <li key={f.title} className="rounded-xl border border-border bg-card p-5">
            <span
              aria-hidden
              className={cn("inline-flex size-8 items-center justify-center rounded-lg", f.tone)}
            >
              <f.icon className="size-4" />
            </span>
            <h3 className="mt-4 text-sm font-semibold">{f.title}</h3>
            <p className="mt-1.5 text-sm text-muted-foreground">{f.body}</p>
          </li>
        ))}
      </ul>
      <p className="mx-auto mt-10 max-w-2xl text-center text-xs text-pretty text-muted-foreground">
        Sources: charger data from the U.S. Department of Energy&apos;s
        Alternative Fuels Data Center, car data through Smartcar, maps and
        routes from Mapbox. Built with Next.js, FastAPI and Postgres.
      </p>
    </section>
  );
}
