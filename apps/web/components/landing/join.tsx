import Link from "next/link";
import { ArrowUpRight, Briefcase } from "lucide-react";

import { Logo } from "@/components/brand/logo";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

import { GITHUB_PROFILE_URL, LINKEDIN_URL, RECRUIT_URL } from "./links";

const external = { target: "_blank", rel: "noopener noreferrer" } as const;

/**
 * "Still in development", and the one recruiting line (P7-F14). The source
 * link lives in the header only.
 */
export function JoinSection() {
  return (
    <section aria-labelledby="join-title" className="mx-auto max-w-6xl px-4 pb-16 sm:px-6 sm:pb-24">
      <div className="bg-grid overflow-hidden rounded-2xl border border-border px-6 py-12 text-center sm:py-16">
        <h2 id="join-title" className="text-2xl font-semibold tracking-tight sm:text-3xl">
          ChargeWaze is still in development
        </h2>
        <p className="mx-auto mt-4 max-w-xl text-pretty text-muted-foreground">
          It&apos;s an open-source project, built by one developer and growing
          one feature at a time.
        </p>
        <a
          href={RECRUIT_URL}
          {...external}
          className={cn(
            buttonVariants({ variant: "outline", size: "lg" }),
            "mt-8 h-auto max-w-full py-2.5 text-center whitespace-normal",
          )}
        >
          <Briefcase aria-hidden />
          I&apos;m looking for software engineering opportunities
          <ArrowUpRight aria-hidden />
        </a>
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
        <p>
          Built by Ayush Regmi ·{" "}
          <a href={GITHUB_PROFILE_URL} {...external} className="link">
            GitHub
          </a>{" "}
          ·{" "}
          <a href={LINKEDIN_URL} {...external} className="link">
            LinkedIn
          </a>
        </p>
      </div>
    </footer>
  );
}
