import { ArrowUpRight } from "lucide-react";

import { cn } from "@/lib/utils";

import {
  PHONE_HEIGHTS,
  PHONE_WIDTH,
  phoneSrcSet,
  screenSrc,
  screenSrcSet,
  type ShotId,
  type Theme,
} from "./screens";

/** Below this width the phone crop replaces the desktop screenshot (Tailwind `sm`). */
const PHONE_MEDIA = "(max-width: 639px)";

/**
 * One landing screenshot in both themes: the `.dark` class on <html> picks
 * one (ADR 0014). Below `sm` a `<picture>` source swaps in the phone crop,
 * where the desktop shot would be too small to read, and a link under it
 * opens the full desktop screenshot. Plain <img>: the files are already sized
 * and compressed.
 */
export function Shot({
  id,
  alt,
  width,
  height,
  sizes,
  eager = false,
  className,
}: {
  id: ShotId;
  alt: string;
  /** Desktop screenshot size at 1440 px wide. */
  width: number;
  height: number;
  sizes: string;
  eager?: boolean;
  className?: string;
}) {
  return (
    <>
      {(["light", "dark"] as const).map((theme) => (
        <picture
          key={theme}
          className={theme === "light" ? "block dark:hidden" : "hidden dark:block"}
        >
          <source
            media={PHONE_MEDIA}
            srcSet={phoneSrcSet(id, theme)}
            sizes="100vw"
            width={PHONE_WIDTH}
            height={PHONE_HEIGHTS[id]}
          />
          <img
            alt={alt}
            src={screenSrc(id, theme)}
            srcSet={screenSrcSet(id, theme)}
            sizes={sizes}
            width={width}
            height={height}
            decoding="async"
            loading={eager ? "eager" : "lazy"}
            draggable={false}
            data-theme-image={theme}
            className={cn("block h-auto w-full select-none", className)}
          />
        </picture>
      ))}
    </>
  );
}

/** Phone-only link to the full desktop screenshot of `id`, in the current theme. */
export function FullShotLink({ id, className }: { id: ShotId; className?: string }) {
  return (
    <p className={cn("text-center text-sm sm:hidden", className)}>
      {(["light", "dark"] as Theme[]).map((theme) => (
        <a
          key={theme}
          href={screenSrc(id, theme, 2880)}
          target="_blank"
          rel="noopener noreferrer"
          className={cn(
            "link items-center gap-1",
            theme === "light" ? "inline-flex dark:hidden" : "hidden dark:inline-flex",
          )}
        >
          Open the full screenshot
          <ArrowUpRight aria-hidden className="size-3.5" />
        </a>
      ))}
    </p>
  );
}
