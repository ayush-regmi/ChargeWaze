import Link from "next/link";
import { Suspense } from "react";

import { Logo } from "@/components/brand/logo";

import { MobileProfileLink, MobileProfileLinkView } from "./mobile-nav";

/**
 * Mobile-only top bar: the brand on the left, Profile on the right. On medium
 * screens and up the brand sits at the top of the sidebar and Profile at its
 * bottom instead. The Profile link reads the URL, so it sits in Suspense.
 */
export function TopBar() {
  return (
    <header className="sticky top-0 z-30 flex h-12 items-center justify-between border-b border-border bg-background/85 px-4 backdrop-blur-md md:hidden">
      <Link href="/dashboard" aria-label="ChargeWaze home">
        <Logo />
      </Link>
      <Suspense fallback={<MobileProfileLinkView active={false} />}>
        <MobileProfileLink />
      </Suspense>
    </header>
  );
}
