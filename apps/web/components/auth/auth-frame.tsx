import Link from "next/link";
import type { ReactNode } from "react";

import { AuthShowcase, type AuthScreen } from "@/components/auth/auth-showcase";
import { Logo } from "@/components/brand/logo";

/**
 * The sign-in / sign-up shell (P7-F2): the form on the faint grid background
 * (`bg-grid`, ADR 0014) on the left, and from `lg` up a narrow panel on the
 * right with a phone screenshot of `screen`. Below `lg` only the form column
 * shows.
 *
 * Each page renders this itself (rather than a shared route layout) so it can
 * pick its own screen while staying a static server component.
 */
export function AuthFrame({ screen, children }: { screen: AuthScreen; children: ReactNode }) {
  return (
    <div className="flex min-h-full">
      <div className="bg-grid flex min-w-0 flex-1 flex-col">
        <header className="flex h-14 items-center px-6">
          <Link href="/" aria-label="ChargeWaze home">
            <Logo />
          </Link>
        </header>
        <main className="flex flex-1 items-start justify-center px-4 pt-[10vh] pb-16">
          <div className="w-full max-w-sm">{children}</div>
        </main>
      </div>
      <AuthShowcase screen={screen} className="hidden shrink-0 lg:flex lg:w-[420px] xl:w-[480px]" />
    </div>
  );
}
