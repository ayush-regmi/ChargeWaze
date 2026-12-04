import { BatteryCharging, ChartColumn, PlugZap, Route } from "lucide-react";

import { cn } from "@/lib/utils";

const FEATURES = [
  {
    icon: Route,
    tone: "bg-primary/10 text-primary",
    title: "Charging-aware routes",
    body: "Its own optimizer picks the charging stops that get you there fastest without dropping below your reserve.",
  },
  {
    icon: BatteryCharging,
    tone: "bg-success/10 text-success",
    title: "Live car data",
    body: "Battery, range and charging state from your car through Smartcar, each with the time it was recorded.",
  },
  {
    icon: PlugZap,
    tone: "bg-success/10 text-success",
    title: "Chargers in the US and Canada",
    body: "Station data from the AFDC, filtered to your car's connectors and the charging power you want.",
  },
  {
    icon: ChartColumn,
    tone: "bg-info/10 text-info",
    title: "Planned against actual",
    body: "After a drive, see what the plan predicted next to what the car reported, with quality flags.",
  },
] as const;

const STACK = ["Next.js", "FastAPI", "Postgres (Supabase)", "Mapbox", "Smartcar", "AFDC"];

/** What the app does, and what it's built with (for recruiters). */
export function Features() {
  return (
    <section aria-labelledby="features-title" className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-24">
      <h2 id="features-title" className="text-center text-2xl font-semibold tracking-tight sm:text-3xl">
        Everything an EV trip needs, in one place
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
      <p className="mt-10 text-center text-sm text-muted-foreground">
        <span className="font-medium text-foreground">Built with</span>{" "}
        {STACK.join(" · ")}
      </p>
    </section>
  );
}
