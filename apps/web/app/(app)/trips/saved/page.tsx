import { Plus } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";

import { BrowserSavedTrips } from "@/components/trips/browser-saved-trips";
import { TripList } from "@/components/trips/trip-list";
import { buttonVariants } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/page-header";
import { requireSessionApi } from "@/lib/session-api";
import type { UnitSystem } from "@/lib/units";

import { cursorParam, ExpiredPage, historyHref, one, type RawParams } from "../_lists/paging";

export const metadata: Metadata = { title: "Saved plans" };

const PAGE_LIMIT = 20;

type SearchParams = Promise<RawParams>;

function savedHref(cursor: string | null = null): string {
  return cursor ? `/trips/saved?cursor=${encodeURIComponent(cursor)}` : "/trips/saved";
}

/**
 * Saved plans: trips the user saved from the planner, newest first. The
 * "Observed drives" tab that lived here (`?view=observed`) is now Drive
 * history (`/trips/history`, P7-F13); old links redirect there.
 */
export default function SavedPlansPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <section className="mx-auto max-w-3xl space-y-6">
      <PageHeader
        title="Saved plans"
        description="Plans you saved, newest first. Each one shows the plan as it was made."
        actions={
          <Link href="/trips" className={buttonVariants({ size: "sm" })}>
            <Plus aria-hidden />
            Plan a trip
          </Link>
        }
      />
      <Suspense fallback={<p className="text-sm text-muted-foreground">Loading saved plans…</p>}>
        <SavedPlans searchParams={searchParams} />
      </Suspense>
    </section>
  );
}

async function SavedPlans({ searchParams }: { searchParams: SearchParams }) {
  await connection();
  const params = await searchParams;
  const cursor = cursorParam(params);
  if (one(params, "view") === "observed") {
    redirect(
      historyHref(one(params, "review") === "needs_review" ? "needs_review" : "all", cursor),
    );
  }

  const api = await requireSessionApi(savedHref(cursor));
  const [{ data: me }, list] = await Promise.all([
    api.GET("/api/v1/me"),
    api
      .GET("/api/v1/trips", {
        params: {
          query: { saved: true, limit: PAGE_LIMIT, ...(cursor ? { cursor } : {}) },
        },
      })
      .catch(() => null),
  ]);
  const units: UnitSystem = me?.preferences.units ?? "imperial";

  if (list?.response.status === 422 && cursor) return <ExpiredPage href={savedHref()} />;
  if (!list?.data) {
    return (
      <p role="alert" className="text-sm text-destructive">
        Couldn&apos;t load your saved plans. Please refresh to try again.
      </p>
    );
  }

  const next = list.data.next_cursor;
  return (
    <>
      {cursor ? null : <BrowserSavedTrips units={units} />}
      <TripList
        items={list.data.items}
        units={units}
        nextHref={next ? savedHref(next) : null}
        firstHref={cursor ? savedHref() : null}
      />
    </>
  );
}
