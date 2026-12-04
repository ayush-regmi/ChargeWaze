import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";

import { RefreshButton } from "@/components/dashboard/refresh-button";
import { VehicleIllustration } from "@/components/dashboard/vehicle-illustration";
import { DisconnectButton } from "@/components/garage/disconnect-button";
import { FreshnessBadge } from "@/components/garage/freshness-badge";
import { LocalTime } from "@/components/garage/local-time";
import { SpecsEditor } from "@/components/garage/specs-editor";
import { ReadingList } from "@/components/garage/vehicle-card";
import { requireSessionApi, sessionIsDemo } from "@/lib/session-api";
import type { UnitSystem } from "@/lib/units";
import { cn } from "@/lib/utils";
import { vehicleTitle } from "@/lib/vehicles";

export const metadata: Metadata = { title: "Car" };

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default function VehiclePage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <section className="mx-auto max-w-4xl space-y-6">
      <Link
        href="/garage"
        className="text-sm text-muted-foreground underline-offset-[3px] hover:text-foreground hover:underline"
      >
        ← Back to Garage
      </Link>
      <Suspense fallback={<p className="text-sm text-muted-foreground">Loading vehicle…</p>}>
        <VehicleDetails params={params} />
      </Suspense>
    </section>
  );
}

async function VehicleDetails({ params }: { params: Promise<{ id: string }> }) {
  await connection();
  const { id } = await params;
  if (!UUID_RE.test(id)) notFound();

  const api = await requireSessionApi(`/garage/${id}`);
  const [{ data, response }, { data: me }, { data: state }, demo] = await Promise.all([
    api.GET("/api/v1/vehicles/{vehicle_id}", {
      params: { path: { vehicle_id: id } },
    }),
    api.GET("/api/v1/me"),
    // Cached state for the "Latest readings" chips; failing only hides them.
    api.GET("/api/v1/vehicles/{vehicle_id}/state", {
      params: { path: { vehicle_id: id } },
    }),
    sessionIsDemo(),
  ]);
  if (response.status === 404) notFound();
  if (!data) {
    return (
      <p role="alert" className="text-sm text-destructive">
        Couldn&apos;t load this vehicle. Please refresh to try again.
      </p>
    );
  }

  const title = vehicleTitle(data);
  // /me failing shouldn't hide the car; fall back to the default preference.
  const units: UnitSystem = me?.preferences.units ?? "imperial";
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
          <p className="text-sm capitalize text-muted-foreground">
            {data.connection_status}
            {data.connection_status === "connected" && data.connected_at ? (
              <span className="normal-case">
                {" "}
                since <LocalTime iso={data.connected_at} />
              </span>
            ) : null}
            {data.connection_status === "disconnected" && data.disconnected_at ? (
              <span className="normal-case">
                {" "}
                on <LocalTime iso={data.disconnected_at} />
              </span>
            ) : null}
          </p>
        </div>
        {data.connection_status === "connected" ? (
          <DisconnectButton vehicleId={data.id} vehicleName={title} />
        ) : null}
      </div>

      <section
        aria-label="Latest data"
        className="grid gap-6 rounded-xl border border-border bg-card p-5 sm:p-6 md:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)]"
      >
        <VehicleIllustration
          sizes="(min-width: 768px) 384px, 100vw"
          className={cn(
            "mx-auto max-w-sm md:self-center",
            data.connection_status !== "connected" && "opacity-50",
          )}
        />
        {/* Top-aligned: a Refresh message growing this column must not
            re-center it and move the button (Notion: Dashboard/Garage). */}
        <div className="space-y-4 md:self-start md:py-2">
          <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-2">
            <FreshnessBadge vehicle={data} demo={demo} />
            {data.connection_status === "connected" && data.is_stale && !demo ? (
              <RefreshButton vehicleId={data.id} align="end" />
            ) : null}
          </div>
          <div className="space-y-2">
            <h2 className="text-sm font-medium">Latest readings</h2>
            <ReadingList state={state} supported={data.supported_signals} units={units} />
          </div>
        </div>
      </section>

      <SpecsEditor vehicleId={data.id} specs={data.specs} units={units} />
    </div>
  );
}
