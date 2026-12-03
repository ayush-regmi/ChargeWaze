import { Zap } from "lucide-react";

import { cn } from "@/lib/utils";

/**
 * ChargeWaze mark: a white bolt in a small brand-purple rounded square. Same
 * drawing as the site icon (app/icon.svg).
 */
export function LogoMark({ className }: { className?: string }) {
  return (
    <span
      aria-hidden
      className={cn(
        "inline-flex size-6 items-center justify-center rounded-md bg-brand text-brand-foreground",
        className,
      )}
    >
      <Zap className="size-3.5" strokeWidth={2.5} fill="currentColor" />
    </span>
  );
}

/** Mark plus wordmark. */
export function Logo({ className }: { className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-2 text-sm font-semibold tracking-tight", className)}>
      <LogoMark />
      <span>ChargeWaze</span>
    </span>
  );
}
