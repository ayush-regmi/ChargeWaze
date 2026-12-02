"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import {
  deleteBrowserTrip,
  toTripDetail,
  toTripListItem,
  useBrowserTrips,
} from "@/lib/demo-saved-trips";
import type { UnitSystem } from "@/lib/units";
import { useIsDemoAccount } from "@/lib/use-demo-account";

import { TripDetail } from "./trip-detail";
import { TripList } from "./trip-list";

const BROWSER_ONLY_NOTE =
  "Kept only in this browser: they don't reach our servers, don't appear on other devices, and clearing this site's data removes them.";

/**
 * "Saved in this browser" on Saved trips: the demo account's browser-only
 * saves (`lib/demo-saved-trips`). Renders nothing for other accounts or when
 * there are none.
 */
export function BrowserSavedTrips({ units }: { units: UnitSystem }) {
  const demo = useIsDemoAccount();
  const trips = useBrowserTrips();
  if (!demo || !trips || trips.length === 0) return null;
  return (
    <section aria-labelledby="browser-trips-title" className="space-y-2" data-testid="browser-trips">
      <div className="space-y-0.5">
        <h2 id="browser-trips-title" className="text-sm font-medium">
          Saved in this browser
        </h2>
        <p className="text-xs text-muted-foreground">{BROWSER_ONLY_NOTE}</p>
      </div>
      <TripList
        items={trips.map(toTripListItem)}
        units={units}
        hrefBase="/trips/local/"
        nextHref={null}
        firstHref={null}
      />
    </section>
  );
}

function DeleteBrowserTripButton({ tripId, tripName }: { tripId: string; tripName: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  return (
    <AlertDialog open={open} onOpenChange={setOpen}>
      <AlertDialogTrigger asChild>
        <Button variant="outline" size="sm">
          Delete
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Delete this trip?</AlertDialogTitle>
          <AlertDialogDescription>
            {tripName} will be removed from this browser. This can&apos;t be undone.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancel</AlertDialogCancel>
          <Button
            variant="destructive"
            onClick={() => {
              deleteBrowserTrip(tripId);
              setOpen(false);
              router.push("/trips/saved");
            }}
          >
            Delete
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

/** The trip page for a browser-saved trip (`/trips/local/[id]`). */
export function BrowserTripView({ id, units }: { id: string; units: UnitSystem }) {
  const trips = useBrowserTrips();
  if (trips === null) {
    return <p className="text-sm text-muted-foreground">Loading trip…</p>;
  }
  const trip = trips.find((t) => t.id === id);
  if (!trip) {
    return (
      <div role="alert" className="space-y-1 text-sm">
        <p className="font-medium">This trip isn&apos;t saved in this browser.</p>
        <p className="text-muted-foreground">
          Demo trips are kept only in the browser that saved them.{" "}
          <Link href="/trips" className="link">
            Plan a trip
          </Link>
        </p>
      </div>
    );
  }
  const name = `${trip.plan.origin.label ?? "Unnamed start"} → ${
    trip.plan.destination.label ?? "Unnamed destination"
  }`;
  return (
    <>
      <p className="rounded-md border border-border bg-muted/40 px-3 py-2 text-xs text-muted-foreground">
        {BROWSER_ONLY_NOTE}
      </p>
      <TripDetail
        trip={toTripDetail(trip)}
        units={units}
        deleteButton={<DeleteBrowserTripButton tripId={trip.id} tripName={name} />}
      />
    </>
  );
}
