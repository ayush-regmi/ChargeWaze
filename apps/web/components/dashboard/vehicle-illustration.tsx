import { cn } from "@/lib/utils";

const SRC = "/vehicles/ev-crossover.svg";

/**
 * The generic EV crossover (P7-D3), the same for every car. The SVG is used
 * as a mask over a theme token, so its shading follows light and dark mode
 * without a second file. Decorative: the car's name is always next to it.
 */
export function VehicleIllustration({
  className,
  glow = true,
}: {
  className?: string;
  /** A soft brand-purple glow under the car. */
  glow?: boolean;
}) {
  const mask = {
    maskImage: `url(${SRC})`,
    WebkitMaskImage: `url(${SRC})`,
    maskSize: "contain",
    WebkitMaskSize: "contain",
    maskRepeat: "no-repeat",
    WebkitMaskRepeat: "no-repeat",
    maskPosition: "center",
    WebkitMaskPosition: "center",
  } as const;
  return (
    <div
      aria-hidden
      data-testid="vehicle-illustration"
      className={cn("relative aspect-[57/25] w-full", className)}
    >
      {glow ? (
        <div className="absolute inset-x-[12%] bottom-[2%] h-1/4 rounded-full bg-primary/20 blur-2xl" />
      ) : null}
      <div className="absolute inset-0 bg-foreground" style={mask} />
    </div>
  );
}
