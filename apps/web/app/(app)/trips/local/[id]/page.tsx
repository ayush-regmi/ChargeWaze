import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";

import { BrowserTripView } from "@/components/trips/browser-saved-trips";
import { requireSessionApi } from "@/lib/session-api";
import type { UnitSystem } from "@/lib/units";

export const metadata: Metadata = { title: "Saved plan" };

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

type Props = { params: Promise<{ id: string }> };

/**
 * A trip the demo account saved in this browser (ADR 0012,
 * `lib/demo-saved-trips`). The plan comes from localStorage, not the API;
 * only the units preference is read from the server.
 */
export default function BrowserTripPage(props: Props) {
  return (
    <section className="mx-auto max-w-3xl space-y-6">
      <Suspense fallback={<p className="text-sm text-muted-foreground">Loading trip…</p>}>
        <BrowserTrip {...props} />
      </Suspense>
    </section>
  );
}

async function BrowserTrip({ params }: Props) {
  await connection();
  const { id } = await params;
  if (!UUID_RE.test(id)) notFound();

  const api = await requireSessionApi(`/trips/local/${id}`);
  const { data: me } = await api.GET("/api/v1/me").catch(() => ({ data: undefined }));
  const units: UnitSystem = me?.preferences.units ?? "imperial";

  return (
    <>
      <Link
        href="/trips/saved"
        className="text-sm text-muted-foreground underline-offset-[3px] hover:text-foreground hover:underline"
      >
        ← Saved trips
      </Link>
      <BrowserTripView id={id.toLowerCase()} units={units} />
    </>
  );
}
