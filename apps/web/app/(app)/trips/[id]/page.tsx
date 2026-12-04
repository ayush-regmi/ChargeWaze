import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";

import { parseObservation } from "@/components/trips/observation-format";
import { ObservationPanel } from "@/components/trips/observation-panel";
import { parseStoredPlan } from "@/components/trips/plan-payload";
import { TripDetail } from "@/components/trips/trip-detail";
import { requireSessionApi } from "@/lib/session-api";
import type { UnitSystem } from "@/lib/units";

export const metadata: Metadata = { title: "Saved plan" };

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

type Props = { params: Promise<{ id: string }> };

export default function TripPage(props: Props) {
  return (
    <section className="mx-auto max-w-3xl space-y-6">
      <Suspense fallback={<p className="text-sm text-muted-foreground">Loading trip…</p>}>
        <Trip {...props} />
      </Suspense>
    </section>
  );
}

async function Trip({ params }: Props) {
  await connection();
  const { id } = await params;
  if (!UUID_RE.test(id)) notFound();

  const api = await requireSessionApi(`/trips/${id}`);
  const [{ data: me }, trip] = await Promise.all([
    api.GET("/api/v1/me"),
    api
      .GET("/api/v1/trips/{trip_id}", { params: { path: { trip_id: id } } })
      .catch(() => null),
  ]);
  if (trip?.response.status === 404) notFound();
  const units: UnitSystem = me?.preferences.units ?? "imperial";
  // `null` (or anything unreadable) means no drive has been matched yet (§3.18e).
  const observation = trip?.data ? parseObservation(trip.data.observation) : null;

  return (
    <>
      <Link
        href="/trips/saved"
        className="text-sm text-muted-foreground underline-offset-[3px] hover:text-foreground hover:underline"
      >
        ← Saved trips
      </Link>
      {trip?.data ? (
        <>
          <TripDetail trip={trip.data} units={units} />
          {observation ? (
            <ObservationPanel
              observation={observation}
              plan={parseStoredPlan(trip.data.plan)}
              units={units}
            />
          ) : null}
        </>
      ) : (
        <p role="alert" className="text-sm text-destructive">
          Couldn&apos;t load this trip. Please refresh to try again.
        </p>
      )}
    </>
  );
}
