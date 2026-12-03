"use client";

import { Monitor, Moon, Sun } from "lucide-react";
import { useState, useTransition } from "react";

import { cn } from "@/lib/utils";

import { applyTheme, type Theme } from "./theme";
import { setThemeAction } from "./theme-actions";

const OPTIONS: { value: Theme; label: string; icon: typeof Sun }[] = [
  { value: "light", label: "Light", icon: Sun },
  { value: "dark", label: "Dark", icon: Moon },
  { value: "system", label: "System", icon: Monitor },
];

/**
 * Light / Dark / System segmented control. Applies the choice to the page at
 * once, then saves it in the theme cookie. Pass `initial` from `getTheme()`
 * (components/theme/get-theme.ts) in the server component that renders it.
 */
export function ThemePicker({ initial, className }: { initial: Theme; className?: string }) {
  const [theme, setTheme] = useState<Theme>(initial);
  const [, startTransition] = useTransition();

  const choose = (next: Theme) => {
    setTheme(next);
    applyTheme(next);
    startTransition(() => setThemeAction(next));
  };

  return (
    <div
      role="radiogroup"
      aria-label="Theme"
      className={cn("inline-flex rounded-lg border border-border bg-muted p-0.5", className)}
    >
      {OPTIONS.map(({ value, label, icon: Icon }) => {
        const selected = theme === value;
        return (
          <button
            key={value}
            type="button"
            role="radio"
            aria-checked={selected}
            onClick={() => choose(value)}
            className={cn(
              "inline-flex h-8 items-center gap-1.5 rounded-md px-3 text-sm font-medium transition-colors outline-none focus-visible:ring-[3px] focus-visible:ring-ring/40",
              selected
                ? "bg-background text-foreground shadow-xs"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            <Icon aria-hidden className="size-4" />
            {label}
          </button>
        );
      })}
    </div>
  );
}
