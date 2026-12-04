import { cn } from "@/lib/utils";

/**
 * The right-hand panel of the sign-in / sign-up layout (P7-F2): a screenshot
 * of the Charging page, bleeding off the right edge, with a one-line caption.
 *
 * The screenshots in public/auth/ were taken from the production demo
 * (simulated data) and cropped to the page content, at 960 and 1600 px wide.
 * Both themes are in the markup and the `.dark` class on <html> (ADR 0014)
 * picks one, like the car illustration. Plain <img> rather than next/image:
 * they're already optimized webp. `loading="lazy"` keeps the hidden one (and
 * both on mobile, where the panel is `display: none`) from downloading.
 */
const WIDTH = 1600;
const HEIGHT = 1121;

function srcSet(theme: "light" | "dark") {
  return `/auth/charging-${theme}-960.webp 960w, /auth/charging-${theme}-1600.webp 1600w`;
}

export function AuthShowcase({ className }: { className?: string }) {
  const img = {
    width: WIDTH,
    height: HEIGHT,
    sizes: "(min-width: 1280px) 56vw, 52vw",
    loading: "lazy",
    decoding: "async",
    draggable: false,
    className: "h-auto w-full select-none",
  } as const;
  return (
    <aside
      aria-labelledby="auth-showcase-title"
      data-testid="auth-showcase"
      className={cn(
        "flex-col justify-center gap-8 overflow-hidden border-l border-border bg-muted py-16 pl-12",
        className,
      )}
    >
      <div className="max-w-md space-y-2 pr-12">
        <h2 id="auth-showcase-title" className="text-lg font-semibold tracking-tight">
          Find fast chargers your car can use
        </h2>
        <p className="text-sm text-muted-foreground">
          Search near any place. ChargeWaze starts from DC fast stations with
          your car&apos;s connectors and shows live availability when the
          provider reports it.
        </p>
      </div>
      <div className="w-[120%] max-w-none overflow-hidden rounded-l-xl border-y border-l border-border bg-background">
        {/* eslint-disable-next-line @next/next/no-img-element -- pre-optimized static derivatives, see above */}
        <img
          {...img}
          alt=""
          src="/auth/charging-light-960.webp"
          srcSet={srcSet("light")}
          data-shot="light"
          className={cn(img.className, "block dark:hidden")}
        />
        {/* eslint-disable-next-line @next/next/no-img-element -- pre-optimized static derivatives, see above */}
        <img
          {...img}
          alt=""
          src="/auth/charging-dark-960.webp"
          srcSet={srcSet("dark")}
          data-shot="dark"
          className={cn(img.className, "hidden dark:block")}
        />
      </div>
    </aside>
  );
}
