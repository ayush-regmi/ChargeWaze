"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { cn } from "@/lib/utils";
import { isItemActive, NAV_ITEMS, TRIPS_LINKS } from "@/lib/nav";

/**
 * Phone tab bar: the five main destinations (Profile sits in the top bar, so
 * each tab gets a fifth of the width). Labels are 12px and in `rem`, so they
 * grow with the browser's text size. At 375px every label fits up to 150%
 * text; past the point where "Dashboard" can't fit its tab (a container
 * query, so it follows the text size) it shows its short label, "Home". A
 * label that still can't fit is cut with an ellipsis rather than overlapping
 * its neighbour. The active tab is brand purple.
 */
export function MobileNav() {
  return <MobileNavLinks pathname={usePathname()} />;
}

const TABS = NAV_ITEMS.filter((item) => !item.secondary);
const PROFILE = NAV_ITEMS.find((item) => item.secondary)!;

/**
 * The links themselves. `pathname` is null in the Suspense fallback the layout
 * renders while the URL isn't known yet (prerendering a dynamic route), so no
 * item is highlighted until it streams in.
 */
export function MobileNavLinks({ pathname }: { pathname: string | null }) {
  return (
    <nav
      aria-label="Primary"
      className="fixed inset-x-0 bottom-0 z-40 flex border-t border-border bg-background/85 pb-[env(safe-area-inset-bottom)] backdrop-blur-md md:hidden"
    >
      {TABS.map((item) => {
        const active = isItemActive(pathname, item);
        const Icon = item.icon;
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "@container flex min-w-0 flex-1 flex-col items-center gap-1 pt-2 pb-2 text-xs leading-4 font-medium tracking-tight transition-colors",
              active ? "text-primary" : "text-muted-foreground",
            )}
          >
            <Icon aria-hidden className="size-5 shrink-0" strokeWidth={active ? 2.25 : 1.75} />
            {item.shortLabel ? (
              <>
                {/* 3.75rem: "Dashboard" at 12px with tight tracking, plus a hair. */}
                <span data-nav-label className="hidden max-w-full truncate @min-[3.75rem]:block">
                  {item.label}
                </span>
                <span data-nav-label className="max-w-full truncate @min-[3.75rem]:hidden">
                  {item.shortLabel}
                </span>
              </>
            ) : (
              <span data-nav-label className="max-w-full truncate">
                {item.label}
              </span>
            )}
          </Link>
        );
      })}
    </nav>
  );
}

/** Profile, as an icon at the right of the phone top bar. */
export function MobileProfileLink() {
  return <MobileProfileLinkView active={isItemActive(usePathname(), PROFILE)} />;
}

export function MobileProfileLinkView({ active }: { active: boolean }) {
  const Icon = PROFILE.icon;
  return (
    <Link
      href={PROFILE.href}
      aria-label={PROFILE.label}
      aria-current={active ? "page" : undefined}
      className={cn(
        "-mr-2 flex size-10 items-center justify-center rounded-md transition-colors",
        active ? "text-primary" : "text-muted-foreground hover:text-foreground",
      )}
    >
      <Icon aria-hidden className="size-5" strokeWidth={active ? 2.25 : 1.75} />
    </Link>
  );
}

/**
 * Phone-only sub-navigation at the top of every Trips page: Plan a trip,
 * Saved plans, Drive history. On wider screens the sidebar lists them.
 */
export function TripsSubnav() {
  return <TripsSubnavLinks pathname={usePathname()} />;
}

export function TripsSubnavLinks({ pathname }: { pathname: string | null }) {
  return (
    <nav
      aria-label="Trips"
      className="-mx-4 mb-6 flex gap-5 overflow-x-auto border-b border-border px-4 text-sm md:hidden"
    >
      {TRIPS_LINKS.map((link) => {
        const active = isItemActive(pathname, link);
        return (
          <Link
            key={link.href}
            href={link.href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "-mb-px shrink-0 border-b-2 pb-2.5 whitespace-nowrap",
              active
                ? "border-primary font-medium text-foreground"
                : "border-transparent text-muted-foreground hover:text-foreground",
            )}
          >
            {link.label}
          </Link>
        );
      })}
    </nav>
  );
}
