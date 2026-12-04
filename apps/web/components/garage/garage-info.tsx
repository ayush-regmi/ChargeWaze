import { BatteryCharging, Plus, RadioTower, Route } from "lucide-react";

/**
 * Fills the space under the car list (Notion: Garage): a tile to add another
 * car, and a short note on where the readings come from and how often.
 */
export function GarageInfo({ addVehicle }: { addVehicle: () => Promise<void> }) {
  return (
    <div className="grid gap-3 md:grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)]">
      <form action={addVehicle} className="flex">
        <button
          type="submit"
          className="flex w-full flex-col items-center justify-center gap-2 rounded-lg border border-dashed border-border px-6 py-8 text-center text-sm transition-colors hover:border-primary/40 hover:bg-primary/5 focus-visible:ring-[3px] focus-visible:ring-ring/40 focus-visible:outline-none"
        >
          <span className="flex size-9 items-center justify-center rounded-full bg-primary/10 text-primary">
            <Plus aria-hidden className="size-4" />
          </span>
          <span className="font-medium">Add another vehicle</span>
          <span className="text-xs text-muted-foreground">Connect it through Smartcar</span>
        </button>
      </form>
      <section
        aria-labelledby="garage-data-heading"
        className="space-y-3 rounded-lg border border-border bg-card p-5"
      >
        <h2 id="garage-data-heading" className="text-sm font-medium">
          About your car&apos;s data
        </h2>
        <ul className="space-y-3 text-sm text-muted-foreground">
          <InfoItem icon={<RadioTower aria-hidden className="size-4" />}>
            Readings come from your car through Smartcar. ChargeWaze only reads data; it never
            sends commands to the car.
          </InfoItem>
          <InfoItem icon={<Route aria-hidden className="size-4" />}>
            Cars report every few minutes while driving or charging and go quiet when parked, so
            &ldquo;Not recent&rdquo; overnight is normal.
          </InfoItem>
          <InfoItem icon={<BatteryCharging aria-hidden className="size-4" />}>
            <span className="text-foreground">Refresh</span> asks the car for its latest state
            once. It&apos;s limited to a few times a day per car.
          </InfoItem>
        </ul>
      </section>
    </div>
  );
}

function InfoItem({ icon, children }: { icon: React.ReactNode; children: React.ReactNode }) {
  return (
    <li className="flex gap-3">
      <span className="mt-0.5 shrink-0 text-primary">{icon}</span>
      <span>{children}</span>
    </li>
  );
}
