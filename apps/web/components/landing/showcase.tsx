"use client";

import { Tabs } from "radix-ui";

import { cn } from "@/lib/utils";

import {
  SCREEN_HEIGHT,
  SCREEN_WIDTH,
  SCREENS,
  type Screen,
  screenSrc,
  screenSrcSet,
} from "./screens";

/**
 * Three tabs that swap app screenshots (Analytics, Trip planner, Charging),
 * as on Dub's landing page. The first tab is selected by default and its
 * screenshot is the one loaded eagerly. Radix Tabs gives the tablist roles
 * and arrow-key navigation.
 */
export function Showcase() {
  return (
    <Tabs.Root defaultValue={SCREENS[0].id} className="flex flex-col items-center">
      <Tabs.List
        aria-label="App pages"
        className="flex flex-wrap justify-center gap-1 sm:gap-2"
      >
        {SCREENS.map((s) => (
          <Tabs.Trigger
            key={s.id}
            value={s.id}
            className={cn(
              "inline-flex h-10 items-center gap-2 rounded-lg border border-transparent px-2.5 text-sm sm:px-3 font-medium text-muted-foreground transition-colors outline-none",
              "hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/40",
              "data-[state=active]:border-border data-[state=active]:bg-background data-[state=active]:text-foreground",
            )}
          >
            <span
              aria-hidden
              className={cn("hidden size-6 items-center justify-center rounded-md sm:inline-flex", s.tone)}
            >
              <s.icon className="size-3.5" strokeWidth={2.25} />
            </span>
            {s.label}
          </Tabs.Trigger>
        ))}
      </Tabs.List>
      {SCREENS.map((s, i) => (
        <Tabs.Content
          key={s.id}
          value={s.id}
          className="mt-8 w-full outline-none sm:mt-10"
        >
          <ScreenFrame screen={s} eager={i === 0} />
        </Tabs.Content>
      ))}
    </Tabs.Root>
  );
}

function ScreenFrame({ screen, eager }: { screen: Screen; eager: boolean }) {
  const img = {
    width: SCREEN_WIDTH,
    height: SCREEN_HEIGHT,
    sizes: "(min-width: 1152px) 1088px, 96vw",
    decoding: "async",
    loading: eager ? "eager" : "lazy",
    draggable: false,
  } as const;
  return (
    <figure className="relative">
      <div className="rounded-2xl border border-border bg-card/60 p-1.5 sm:p-2">
        <div className="overflow-hidden rounded-xl border border-border bg-background">
          {/* Both themes are in the markup and the `.dark` class on <html>
              picks one (ADR 0014), like the car illustration. Plain <img>:
              the files are already sized and compressed. */}
          {/* eslint-disable-next-line @next/next/no-img-element -- pre-optimized static derivatives */}
          <img
            {...img}
            alt={screen.alt}
            src={screenSrc(screen.id, "light")}
            srcSet={screenSrcSet(screen.id, "light")}
            data-theme-image="light"
            className="block h-auto w-full select-none dark:hidden"
          />
          {/* eslint-disable-next-line @next/next/no-img-element -- pre-optimized static derivatives */}
          <img
            {...img}
            alt={screen.alt}
            src={screenSrc(screen.id, "dark")}
            srcSet={screenSrcSet(screen.id, "dark")}
            data-theme-image="dark"
            className="hidden h-auto w-full select-none dark:block"
          />
        </div>
      </div>
      <figcaption className="relative mt-3 flex items-start gap-3 rounded-xl bg-foreground p-4 text-background sm:mx-10 sm:-mt-14 sm:items-center sm:p-5">
        <span
          aria-hidden
          className="inline-flex size-9 shrink-0 items-center justify-center rounded-lg border border-background/15"
        >
          <screen.icon className="size-4" />
        </span>
        <span className="space-y-0.5">
          <span className="block text-sm font-semibold sm:text-base">{screen.title}</span>
          <span className="block text-sm text-background/70">{screen.description}</span>
        </span>
      </figcaption>
    </figure>
  );
}
