"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";

import { createClient } from "@/lib/supabase/browser";

import { wakeApi } from "./wake-api";

/** After this long, offer the sample trip while the demo keeps opening. */
export const SLOW_AFTER_MS = 8_000;
/** Give up after this long: past the ~1 min Render cold start, with margin. */
export const GIVE_UP_AFTER_MS = 90_000;

/**
 * - `idle`: not started, or ready to try again after a failure.
 * - `opening`: signing in and waking the API.
 * - `slow`: still opening after `SLOW_AFTER_MS`.
 * - `timeout`: gave up after `GIVE_UP_AFTER_MS`.
 * - `error`: sign-in failed (`error` holds the message).
 */
export type DemoOpenPhase = "idle" | "opening" | "slow" | "timeout" | "error";

class DemoTimeout extends Error {}

/**
 * Opens the shared demo account (P6-F2, ADR 0012) for "Explore demo" and
 * "Explore the demo" (P7-F16). Starts waking the API when the button
 * mounts, then on click signs in and waits for the API in parallel, and
 * only then navigates to the Dashboard. If that takes longer than
 * `SLOW_AFTER_MS` the phase turns `slow`, and after `GIVE_UP_AFTER_MS` it
 * turns `timeout`; the UI offers the static sample trip in both.
 */
export function useOpenDemo({ email, password }: { email: string; password: string }) {
  const router = useRouter();
  const [phase, setPhase] = useState<DemoOpenPhase>("idle");
  const [error, setError] = useState<string | null>(null);
  const attempt = useRef(0);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);

  const clearTimers = useCallback(() => {
    timers.current.forEach(clearTimeout);
    timers.current = [];
  }, []);

  useEffect(() => {
    // Start waking the API while the visitor reads the page.
    void wakeApi();
    return () => {
      attempt.current += 1; // Ignore whatever the last attempt resolves to.
      clearTimers();
    };
  }, [clearTimers]);

  const open = useCallback(async () => {
    const id = ++attempt.current;
    const current = () => attempt.current === id;
    clearTimers();
    setError(null);
    setPhase("opening");

    let giveUp: () => void = () => {};
    const deadline = new Promise<never>((_, reject) => {
      giveUp = () => reject(new DemoTimeout());
    });
    timers.current.push(
      setTimeout(() => current() && setPhase("slow"), SLOW_AFTER_MS),
      setTimeout(() => {
        giveUp();
        // Also covers a navigation that never finishes after the race below.
        if (current()) setPhase("timeout");
      }, GIVE_UP_AFTER_MS),
    );

    try {
      // supabase-js resolves with `{ error }` rather than rejecting, so the
      // sign-in throws on its own here: a refused sign-in then fails the
      // join at once instead of waiting for the API to wake.
      const signIn = createClient()
        .auth.signInWithPassword({ email, password })
        .then(({ error: err }) => {
          if (err) throw err;
        });
      await Promise.race([Promise.all([signIn, wakeApi()]), deadline]);
      if (!current()) return;
      // The API is awake, so the Dashboard renders without waiting on a
      // cold start. The timers stay on: this component unmounts when the
      // navigation lands, and if it doesn't land the visitor still gets the
      // slow and timeout states.
      router.push("/dashboard");
      router.refresh();
    } catch (err) {
      if (!current()) return;
      clearTimers();
      if (err instanceof DemoTimeout) {
        setPhase("timeout");
        return;
      }
      setError(err instanceof Error ? err.message : null);
      setPhase("error");
    }
  }, [clearTimers, email, password, router]);

  return { phase, error, open };
}
