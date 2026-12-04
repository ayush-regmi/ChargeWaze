import { cn } from "@/lib/utils";

/**
 * The right-hand panel of the sign-in / sign-up pages (P7-F2): a short
 * heading and caption above a phone-sized screenshot of one app screen, in a
 * plain phone-shaped frame. Each page picks its screen: sign-up shows
 * Charging, sign-in shows the Trip planner.
 *
 * The screenshots in public/auth/ are phone viewports (390 × 844 CSS px)
 * taken from the production demo (simulated data), at 540 and 1080 px wide.
 * Both themes are in the markup and the `.dark` class on <html> (ADR 0014)
 * picks one, like the car illustration. Plain <img> rather than next/image:
 * they're already optimized webp. `loading="lazy"` keeps the hidden one (and
 * both below `lg`, where the panel is `display: none`) from downloading.
 *
 * The phone is sized by height (`--screen-h`) so it fits a laptop viewport
 * with the heading, and the text column is `w-min` so it wraps to the
 * phone's width.
 */
export type AuthScreen = "charging" | "planner";

const COPY: Record<AuthScreen, { title: string; caption: string }> = {
  charging: {
    title: "Find fast chargers your car can use",
    caption:
      "Search near any place. ChargeWaze starts from DC fast stations with your car's connectors and shows live availability when the provider reports it.",
  },
  planner: {
    title: "Plan a trip with charging stops",
    caption:
      "ChargeWaze picks the stops your car needs on the route and shows your charge on arrival at each one, the time spent charging and the total trip time.",
  },
};

/** Screenshot size in CSS px (a phone viewport). */
const WIDTH = 390;
const HEIGHT = 844;

function srcSet(screen: AuthScreen, theme: "light" | "dark") {
  return `/auth/${screen}-${theme}-540.webp 540w, /auth/${screen}-${theme}-1080.webp 1080w`;
}

export function AuthShowcase({
  screen,
  className,
}: {
  screen: AuthScreen;
  className?: string;
}) {
  const { title, caption } = COPY[screen];
  const titleId = `auth-showcase-${screen}-title`;
  const img = {
    width: WIDTH,
    height: HEIGHT,
    // The screen renders at most ~296 px wide (see --screen-h below).
    sizes: "300px",
    loading: "lazy",
    decoding: "async",
    draggable: false,
    className: "h-full w-full select-none object-cover object-top",
  } as const;
  return (
    <aside
      aria-labelledby={titleId}
      data-testid="auth-showcase"
      className={cn(
        "flex-col items-center justify-center border-l border-border bg-muted px-8 py-10",
        "[--screen-h:min(66vh,640px)]",
        className,
      )}
    >
      <div className="flex w-min flex-col gap-6">
        <div className="space-y-2">
          <h2 id={titleId} className="text-lg font-semibold tracking-tight">
            {title}
          </h2>
          <p className="text-sm text-muted-foreground">{caption}</p>
        </div>
        <div className="rounded-[2.5rem] border border-border bg-background p-2">
          <div className="h-(--screen-h) w-[calc(var(--screen-h)*390/844)] overflow-hidden rounded-[2rem] border border-border">
            {/* eslint-disable-next-line @next/next/no-img-element -- pre-optimized static derivatives, see above */}
            <img
              {...img}
              alt=""
              src={`/auth/${screen}-light-540.webp`}
              srcSet={srcSet(screen, "light")}
              data-shot="light"
              className={cn(img.className, "block dark:hidden")}
            />
            {/* eslint-disable-next-line @next/next/no-img-element -- pre-optimized static derivatives, see above */}
            <img
              {...img}
              alt=""
              src={`/auth/${screen}-dark-540.webp`}
              srcSet={srcSet(screen, "dark")}
              data-shot="dark"
              className={cn(img.className, "hidden dark:block")}
            />
          </div>
        </div>
      </div>
    </aside>
  );
}
