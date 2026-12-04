import Link from "next/link";

import { Logo } from "@/components/brand/logo";
import { buttonVariants } from "@/components/ui/button";

import { GitHubIcon } from "./github-icon";
import { GITHUB_REPO_URL } from "./links";

/** Landing header: logo, GitHub (the page's one source link, P7-F14), Sign in / Sign up (P7-F1). */
export function LandingHeader() {
  return (
    <header className="sticky top-0 z-20 border-b border-border bg-background/80 backdrop-blur">
      <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
        <Link href="/" aria-label="ChargeWaze home" className="shrink-0">
          <Logo className="text-base" />
        </Link>
        <nav aria-label="Main" className="flex items-center gap-1 sm:gap-2">
          <a
            href={GITHUB_REPO_URL}
            target="_blank"
            rel="noopener noreferrer"
            className={buttonVariants({ variant: "ghost", size: "sm" })}
          >
            <GitHubIcon />
            <span className="sr-only sm:not-sr-only">GitHub</span>
          </a>
          <Link href="/sign-in" className={buttonVariants({ variant: "outline", size: "sm" })}>
            Sign in
          </Link>
          <Link href="/sign-up" className={buttonVariants({ size: "sm" })}>
            Sign up
          </Link>
        </nav>
      </div>
    </header>
  );
}
