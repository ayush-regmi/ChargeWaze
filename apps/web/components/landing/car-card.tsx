import { CAR_HEIGHT, CAR_WIDTH, screenSrc, screenSrcSet } from "./screens";

const ALT =
  "The dashboard's car card from the demo: a simulated Toyota bZ at 62 % battery with 137 mi of range.";

/**
 * The Dashboard's car card (P7-F5) under the hero, as a screenshot from the
 * demo account: the landing page stays static and signed out, so it doesn't
 * render the live Dashboard component. Both themes are in the markup and the
 * `.dark` class on <html> picks one (ADR 0014).
 */
export function CarCard() {
  const img = {
    width: CAR_WIDTH,
    height: CAR_HEIGHT,
    sizes: "(min-width: 1024px) 960px, 92vw",
    decoding: "async",
    loading: "eager",
    draggable: false,
  } as const;
  return (
    <section aria-label="The dashboard" className="mx-auto max-w-5xl px-4 pb-14 sm:px-6 sm:pb-20">
      <figure className="relative isolate">
        <div aria-hidden className="absolute inset-x-[15%] inset-y-[10%] -z-10 rounded-full bg-primary/15 blur-3xl" />
        {/* eslint-disable-next-line @next/next/no-img-element -- pre-optimized static derivatives */}
        <img
          {...img}
          alt={ALT}
          src={screenSrc("car", "light")}
          srcSet={screenSrcSet("car", "light")}
          data-theme-image="light"
          className="block h-auto w-full rounded-xl select-none dark:hidden"
        />
        {/* eslint-disable-next-line @next/next/no-img-element -- pre-optimized static derivatives */}
        <img
          {...img}
          alt={ALT}
          src={screenSrc("car", "dark")}
          srcSet={screenSrcSet("car", "dark")}
          data-theme-image="dark"
          className="hidden h-auto w-full rounded-xl select-none dark:block"
        />
        <figcaption className="mt-3 text-center text-xs text-muted-foreground">
          Screenshots on this page come from the public demo, with a simulated car.
        </figcaption>
      </figure>
    </section>
  );
}
