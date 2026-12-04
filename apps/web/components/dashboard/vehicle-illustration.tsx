import { cn } from "@/lib/utils";

/**
 * The owner's car illustration (P7-D3), the same for every car: a silver car
 * for the light theme and a dark purple one for dark. Both are in the markup
 * and the `.dark` class on <html> (ADR 0014) picks one, so the theme picker
 * switches it with no flash. Decorative: the car's name is always next to it.
 *
 * The files in public/vehicles/ are pre-cropped to the car (transparent
 * background) at 640 and 1280 px wide, 16:5. Plain <img> rather than
 * next/image: they're already optimized, and two themed images would mean
 * two optimizer round-trips for one picture.
 */
const WIDTH = 640;
const HEIGHT = 200;

function srcSet(theme: "light" | "dark") {
  return `/vehicles/car-${theme}-640.webp 640w, /vehicles/car-${theme}-1280.webp 1280w`;
}

export function VehicleIllustration({
  className,
  glow = true,
  sizes = "(min-width: 768px) 448px, 100vw",
  priority = false,
}: {
  className?: string;
  /** A soft brand-purple glow behind the car. */
  glow?: boolean;
  /** The `sizes` attribute: how wide the picture is drawn. */
  sizes?: string;
  /** Load eagerly (the Dashboard hero is above the fold). */
  priority?: boolean;
}) {
  const img = {
    width: WIDTH,
    height: HEIGHT,
    sizes,
    decoding: "async",
    loading: priority ? "eager" : "lazy",
    className: "relative h-auto w-full select-none",
    draggable: false,
  } as const;
  return (
    <div
      aria-hidden
      data-testid="vehicle-illustration"
      className={cn("relative isolate aspect-[16/5] w-full", className)}
    >
      {glow ? (
        <div className="absolute inset-x-[10%] top-[20%] bottom-[5%] -z-10 rounded-full bg-primary/15 blur-2xl" />
      ) : null}
      {/* Ground shadow: anchors the car on white and on near-black cards. */}
      <div className="absolute inset-x-[8%] -bottom-[3%] -z-10 h-[10%] rounded-[50%] bg-foreground/20 blur-md" />
      {/* eslint-disable-next-line @next/next/no-img-element -- pre-optimized static derivatives, see above */}
      <img {...img} alt="" src={`/vehicles/car-light-${WIDTH}.webp`} srcSet={srcSet("light")} data-car="light" className={cn(img.className, "block dark:hidden")} />
      {/* eslint-disable-next-line @next/next/no-img-element -- pre-optimized static derivatives, see above */}
      <img {...img} alt="" src={`/vehicles/car-dark-${WIDTH}.webp`} srcSet={srcSet("dark")} data-car="dark" className={cn(img.className, "hidden dark:block")} />
    </div>
  );
}
