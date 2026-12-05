"use client";

import { TriangleAlert } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";

import { LocalTime } from "@/components/garage/local-time";
import { formatSoc } from "@/components/trips/plan-payload";
import { Button } from "@/components/ui/button";
import { parseSocPercent, socPromptDefault } from "@/lib/plan-format";
import { fieldClass } from "@/components/ui/field";

/**
 * Asked when the car's battery reading is missing or older than the stale
 * threshold (`STARTING_SOC_REQUIRED`, api §3.7, phase4_plan D7). The answer is
 * sent as `starting_soc_override`; it's never guessed for the user.
 *
 * Orange marks it as a warning through the border, tint and icon only; the
 * text is the foreground color, so it stays readable (≥ 4.5:1) in both themes.
 *
 * `mode="edit"` is the same input reopened from a plan's "Starting battery ·
 * Edit" (P7-F17): no warning, prefilled with the plan's starting charge, and
 * a Cancel that returns to the plan.
 */
export function PlanSocPrompt({
  lastSoc,
  lastRecordedAt,
  pending,
  onSubmit,
  mode = "stale",
  onCancel,
}: {
  lastSoc: number | null;
  lastRecordedAt: string | null;
  pending: boolean;
  onSubmit: (soc: number) => void;
  mode?: "stale" | "edit";
  onCancel?: () => void;
}) {
  const editing = mode === "edit";
  const input = useRef<HTMLInputElement>(null);
  // Reopened from "Edit": put the cursor in the field.
  useEffect(() => {
    if (editing) input.current?.select();
  }, [editing]);
  const id = useId();
  const [value, setValue] = useState(socPromptDefault(lastSoc));
  const [error, setError] = useState<string | null>(null);

  return (
    <form
      aria-label="Starting battery"
      data-testid="plan-soc-prompt"
      className={
        editing
          ? "space-y-2 rounded-lg border border-border bg-muted/40 p-4 text-sm text-foreground"
          : "space-y-2 rounded-lg border border-warning/40 bg-warning/10 p-4 text-sm text-foreground"
      }
      onSubmit={(e) => {
        e.preventDefault();
        const parsed = parseSocPercent(value);
        if ("error" in parsed) {
          setError(parsed.error);
          return;
        }
        setError(null);
        onSubmit(parsed.value);
      }}
    >
      <p className="flex items-center gap-2 font-semibold">
        {editing ? null : <TriangleAlert aria-hidden className="size-4 shrink-0 text-warning" />}
        How much charge will you start with?
      </p>
      <p>
        {editing ? (
          "The plan uses this instead of your car's reading. It's entered manually and isn't saved to your car."
        ) : lastSoc === null ? (
          "We don't have a battery reading from your car."
        ) : (
          <>
            Your car&apos;s last battery reading ({formatSoc(lastSoc)}
            {lastRecordedAt ? (
              <>
                , <LocalTime iso={lastRecordedAt} />
              </>
            ) : null}
            ) is too old to plan with. Confirm or correct it.
          </>
        )}
      </p>
      <div className="flex flex-wrap items-end gap-2">
        <div className="space-y-1">
          <label htmlFor={id} className="block text-xs font-medium">
            Starting battery (%)
          </label>
          <input
            ref={input}
            id={id}
            inputMode="numeric"
            value={value}
            onChange={(e) => setValue(e.target.value)}
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? `${id}-error` : undefined}
            className={`${fieldClass} w-24`}
          />
        </div>
        <Button type="submit" size="sm" disabled={pending}>
          Plan with this charge
        </Button>
        {onCancel ? (
          <Button type="button" size="sm" variant="ghost" onClick={onCancel}>
            Cancel
          </Button>
        ) : null}
      </div>
      {error ? (
        <p id={`${id}-error`} role="alert" className="text-destructive">
          {error}
        </p>
      ) : null}
    </form>
  );
}
