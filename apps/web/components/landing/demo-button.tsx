"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

import { Button } from "@/components/ui/button";
import { createClient } from "@/lib/supabase/browser";

/**
 * "Get a demo" on the landing page (P7-D7). Signs in to the shared demo
 * account, the same way "Explore the demo" does on the sign-in page
 * (P6-F2, ADR 0012): its credentials are public on purpose, and the API only
 * serves it simulated data.
 */
export function DemoButton({
  email,
  password,
}: {
  email: string;
  password: string;
}) {
  const router = useRouter();
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onClick() {
    setError(null);
    setSubmitting(true);
    try {
      const { error: err } = await createClient().auth.signInWithPassword({
        email,
        password,
      });
      if (err) throw err;
      router.push("/dashboard");
      router.refresh();
    } catch (err) {
      setError(
        err instanceof Error
          ? `The demo couldn't open: ${err.message}`
          : "The demo couldn't open.",
      );
      setSubmitting(false);
    }
  }

  return (
    <>
      <Button
        type="button"
        variant="outline"
        size="lg"
        onClick={onClick}
        disabled={submitting}
      >
        {submitting ? "Opening the demo…" : "Get a demo"}
      </Button>
      {error && (
        <p role="alert" className="basis-full text-center text-sm text-destructive">
          {error}
        </p>
      )}
    </>
  );
}
