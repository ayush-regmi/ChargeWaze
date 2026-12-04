import Link from "next/link";
import { Briefcase } from "lucide-react";

import { Logo } from "@/components/brand/logo";
import { buttonVariants } from "@/components/ui/button";

import { GitHubIcon } from "./github-icon";
import { GITHUB_REPO_URL, RECRUIT_URL } from "./links";

/** "Still in development": join me (GitHub) / recruit me (LinkedIn). */
export function JoinSection() {
  return (
    <section aria-labelledby="join-title" className="mx-auto max-w-6xl px-4 pb-16 sm:px-6 sm:pb-24">
      <div className="bg-grid overflow-hidden rounded-2xl border border-border px-6 py-12 text-center sm:py-16">
        <h2 id="join-title" className="text-2xl font-semibold tracking-tight sm:text-3xl">
          ChargeWaze is still in development
        </h2>
        <p className="mx-auto mt-4 max-w-xl text-pretty text-muted-foreground">
          It&apos;s an open-source project that grows one feature at a time.
          Want to help build it? Join me on GitHub. Want someone who builds
          like this on your project? Recruit me.
        </p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <a
            href={GITHUB_REPO_URL}
            target="_blank"
            rel="noopener noreferrer"
            className={buttonVariants({ size: "lg" })}
          >
            <GitHubIcon />
            Join me
          </a>
          <a
            href={RECRUIT_URL}
            target="_blank"
            rel="noopener noreferrer"
            className={buttonVariants({ variant: "outline", size: "lg" })}
          >
            <Briefcase aria-hidden />
            Recruit me
          </a>
        </div>
      </div>
    </section>
  );
}

export function LandingFooter() {
  return (
    <footer className="border-t border-border">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-6 text-sm text-muted-foreground sm:px-6">
        <Link href="/" aria-label="ChargeWaze home">
          <Logo />
        </Link>
        <a href={GITHUB_REPO_URL} target="_blank" rel="noopener noreferrer" className="link">
          Source on GitHub
        </a>
      </div>
    </footer>
  );
}
