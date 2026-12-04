"use client";

import { BatteryCharging } from "lucide-react";
import { useState, useTransition } from "react";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

import { refreshVehicle } from "./refresh-actions";
import { TimeAgo } from "./time-ago";

type Message = { tone: "info" | "error"; content: React.ReactNode };

/**
 * "Refresh" for a vehicle whose data is stale (ADR 0010): one live read from
 * Smartcar to fill a gap when webhooks were missed. On success the server
 * action revalidates the page, so fresh data replaces the stale banner.
 *
 * Layout: the root is `display: contents`, so the button and the message are
 * placed by the parent's grid: the button keeps its cell and its width
 * ("Refresh" and "Refreshing…" fit the same box), and the message spans the
 * row below. A message appearing never moves the button (Notion: Dashboard).
 */
export function RefreshButton({
  vehicleId,
  align = "start",
}: {
  vehicleId: string;
  /** Which edge of its grid cell the button sits on. */
  align?: "start" | "end";
}) {
  const [pending, startTransition] = useTransition();
  const [message, setMessage] = useState<Message | null>(null);

  function onClick() {
    setMessage(null);
    startTransition(async () => {
      const result = await refreshVehicle(vehicleId);
      if (!result.ok) {
        setMessage({ tone: "error", content: result.error });
      } else if (result.isStale) {
        setMessage({
          tone: "info",
          content: result.recordedAt ? (
            <>
              Your car hasn&apos;t reported anything newer. Its last report was{" "}
              <TimeAgo iso={result.recordedAt} />.
            </>
          ) : (
            "Your car hasn't reported any data yet."
          ),
        });
      }
    });
  }

  return (
    <div className="contents" data-testid="refresh-control">
      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={onClick}
        disabled={pending}
        className={cn(
          // Brand purple outline (ADR 0014: Refresh is purple); the solid
          // purple button on the Dashboard is "Plan a trip".
          "w-32 border-primary/40 text-primary hover:bg-primary/10 hover:text-primary",
          align === "end" ? "justify-self-end" : "justify-self-start",
        )}
      >
        <BatteryCharging aria-hidden className={cn(pending && "animate-pulse")} />
        {pending ? "Refreshing…" : "Refresh"}
      </Button>
      {message ? (
        <p
          role={message.tone === "error" ? "alert" : "status"}
          data-testid="refresh-message"
          className={cn(
            "col-span-full text-xs",
            align === "end" && "sm:text-right",
            message.tone === "error" ? "text-destructive" : "text-muted-foreground",
          )}
        >
          {message.content}
        </p>
      ) : null}
    </div>
  );
}
