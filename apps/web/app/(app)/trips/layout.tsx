import type { Metadata } from "next";
import { Suspense, type ReactNode } from "react";

import { TripsSubnav, TripsSubnavLinks } from "@/components/nav/mobile-nav";

// "Trips" is the fallback tab title for pages without their own. A plain
// string here would stop the root " · ChargeWaze" template from reaching the
// pages below, so the template is repeated.
export const metadata: Metadata = {
  title: { default: "Trips", template: "%s · ChargeWaze" },
};

/**
 * The Trips section (P7-F13): Plan a trip (`/trips`), Saved plans
 * (`/trips/saved`) and Drive history (`/trips/history`). On phones a
 * sub-navigation between them sits above the page; on wider screens the
 * sidebar lists them.
 */
export default function TripsLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <Suspense fallback={<TripsSubnavLinks pathname={null} />}>
        <TripsSubnav />
      </Suspense>
      {children}
    </>
  );
}
