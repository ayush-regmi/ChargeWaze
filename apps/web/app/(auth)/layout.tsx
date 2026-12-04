import Link from "next/link";
import type { ReactNode } from "react";

import { AuthShowcase } from "@/components/auth/auth-showcase";
import { Logo } from "@/components/brand/logo";

/**
 * Sign-in / sign-up layout (P7-F2): the form on the faint grid background
 * (`bg-grid`, ADR 0014) on the left, a Charging-page screenshot on the right
 * from `lg` up. Below `lg` only the form column shows.
 */
export default function AuthLayout({ children }: { children: ReactNode }) {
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
      <AuthShowcase className="hidden lg:flex lg:w-[46%] xl:w-1/2" />
    </div>
  );
}
