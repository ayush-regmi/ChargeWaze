import type { Metadata } from "next";
import { Plus } from "lucide-react";
import { connection } from "next/server";
import { Suspense } from "react";

import { ConnectBanner } from "@/components/garage/connect-banner";
import { GarageInfo } from "@/components/garage/garage-info";
import { EmptyGarage, VehicleCard } from "@/components/garage/vehicle-card";
import { buttonVariants } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/page-header";
import { requireSessionApi, sessionIsDemo } from "@/lib/session-api";
import type { UnitSystem } from "@/lib/units";

import { startVehicleConnect } from "./actions";

export const metadata: Metadata = { title: "Garage" };

export default function GaragePage() {
  return (
    <section className="mx-auto max-w-4xl space-y-6">
      <PageHeader
        title="My Garage"
        description="Connect your EV through Smartcar so ChargeWaze can read its battery level, range and charging status."
        actions={
          <form action={startVehicleConnect}>
            <button type="submit" className={buttonVariants({ size: "sm" })}>
              <Plus aria-hidden />
              Add vehicle
            </button>
          </form>
        }
      />
      <Suspense>
        <ConnectBanner />
      </Suspense>
      <Suspense
        fallback={<p className="text-sm text-muted-foreground">Loading vehicles…</p>}
      >
        <VehicleList />
      </Suspense>
    </section>
  );
}

async function VehicleList() {
  await connection();
  const api = await requireSessionApi("/garage");
  const [{ data }, { data: me }, demo] = await Promise.all([
    api.GET("/api/v1/vehicles"),
    api.GET("/api/v1/me"),
    sessionIsDemo(),
  ]);
  // /me failing only hides the Primary badge; the list still renders.
  const primaryId = me?.preferences.primary_vehicle_id ?? null;
  const units: UnitSystem = me?.preferences.units ?? "imperial";

  if (!data) {
    return (
      <p role="alert" className="text-sm text-destructive">
        Couldn&apos;t load your vehicles. Please refresh to try again.
      </p>
    );
  }
  if (data.items.length === 0) {
    return <EmptyGarage />;
  }
  // Each card shows its car's latest readings (cached state, never a live
  // Smartcar call). A failed state load only hides that card's chips.
  const states = await Promise.all(
    data.items.map((vehicle) =>
      api
        .GET("/api/v1/vehicles/{vehicle_id}/state", {
          params: { path: { vehicle_id: vehicle.id } },
        })
        .then(({ data: state }) => state ?? null)
        .catch(() => null),
    ),
  );
  return (
    <div className="space-y-6">
      <div className="space-y-3">
        {data.items.map((vehicle, i) => (
          <VehicleCard
            key={vehicle.id}
            vehicle={vehicle}
            state={states[i]}
            units={units}
            demo={demo}
            isPrimary={vehicle.id === primaryId}
          />
        ))}
      </div>
      <GarageInfo addVehicle={startVehicleConnect} />
    </div>
  );
}
