import { CAR_HEIGHT, CAR_WIDTH } from "./screens";
import { FullShotLink, Shot } from "./shot";

const ALT =
  "The dashboard's car card from the demo: a simulated Tesla Model Y at 65 % battery with 179 mi of range.";

/**
 * The Dashboard's car card (P7-F5) under the hero, as a screenshot from the
 * demo account: the landing page stays static and signed out, so it doesn't
 * render the live Dashboard component. On phones it's the card as the
 * Dashboard lays it out at that width.
 */
export function CarCard() {
  return (
    <section aria-label="The dashboard" className="mx-auto max-w-5xl px-4 pb-14 sm:px-6 sm:pb-20">
      <figure className="relative isolate">
        <div aria-hidden className="absolute inset-x-[15%] inset-y-[10%] -z-10 rounded-full bg-primary/15 blur-3xl" />
        <Shot
          id="car"
          alt={ALT}
          width={CAR_WIDTH}
          height={CAR_HEIGHT}
          sizes="(min-width: 1024px) 960px, 92vw"
          eager
          className="rounded-xl"
        />
      </figure>
      <FullShotLink id="car" className="mt-3" />
    </section>
  );
}
