import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";

import { ObservationList, type ObservationFilter } from "@/components/trips/observation-list";
import { PageHeader } from "@/components/ui/page-header";
import { requireSessionApi } from "@/lib/session-api";
import type { UnitSystem } from "@/lib/units";

import { cursorParam, ExpiredPage, historyHref, one, type RawParams } from "../_lists/paging";

export const metadata: Metadata = { title: "Drive history" };

const PAGE_LIMIT = 20;

type SearchParams = Promise<RawParams>;

/**
 * Drive history: legs recorded from the car (phase5_plan F7, api-contracts
 * §3.18), newest first. Until P7-F13 this was the "Observed drives" tab of
 * `/trips/saved`; that URL redirects here.
 */
export default function DriveHistoryPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <section className="mx-auto max-w-3xl space-y-6">
      <PageHeader
        title="Drive history"
        description="Drives recorded from your car, newest first. Check the ones marked for review."
      />
      <Suspense fallback={<p className="text-sm text-muted-foreground">Loading drives…</p>}>
        <Drives searchParams={searchParams} />
      </Suspense>
    </section>
  );
}

async function Drives({ searchParams }: { searchParams: SearchParams }) {
  await connection();
  const params = await searchParams;
  const filter: ObservationFilter =
    one(params, "review") === "needs_review" ? "needs_review" : "all";
  const cursor = cursorParam(params);

  const api = await requireSessionApi(historyHref(filter, cursor));
  const [{ data: me }, list] = await Promise.all([
    api.GET("/api/v1/me"),
    api
      .GET("/api/v1/observed-trips", {
        params: {
          query: {
            limit: PAGE_LIMIT,
            ...(filter === "needs_review" ? { review_status: ["needs_review" as const] } : {}),
            ...(cursor ? { cursor } : {}),
          },
        },
      })
      .catch(() => null),
  ]);
  const units: UnitSystem = me?.preferences.units ?? "imperial";

  if (list?.response.status === 422 && cursor) return <ExpiredPage href={historyHref(filter)} />;
  if (!list?.data) {
    return (
      <p role="alert" className="text-sm text-destructive">
        Couldn&apos;t load your drives. Please refresh to try again.
      </p>
    );
  }

  const next = list.data.next_cursor;
  return (
    <ObservationList
      items={list.data.items}
      units={units}
      filter={filter}
      filterHrefs={{ all: historyHref("all"), needs_review: historyHref("needs_review") }}
      nextHref={next ? historyHref(filter, next) : null}
      firstHref={cursor ? historyHref(filter) : null}
    />
  );
}
