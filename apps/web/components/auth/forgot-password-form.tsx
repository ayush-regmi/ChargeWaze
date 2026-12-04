"use client";

import { useId, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";

import { EMAIL_PLACEHOLDER } from "@/components/auth/password-rule";
import { buttonVariants } from "@/components/ui/button";
import { fieldClass, labelClass } from "@/components/ui/field";
import { RESET_PASSWORD_PATH, recoveryErrorMessage } from "@/lib/auth-error";
import { isDemoEmail } from "@/lib/demo";
import { createClient } from "@/lib/supabase/browser";
import { cn } from "@/lib/utils";

/** Shown after every request, whether or not the account exists. */
export const RESET_SENT_MESSAGE =
  "If an account exists for that email, we've sent a link to reset your password.";
export const DEMO_RESET_REFUSED = "The demo account's password can't be changed.";
export const RESET_RATE_LIMITED = "Too many reset requests. Wait a minute, then try again.";
export const RESET_FAILED = "We couldn't send the reset email. Please try again.";

/**
 * "Forgot password?" (P7-F15, P7-D12). Asks Supabase to email a recovery
 * link that comes back through `/auth/callback` to `/reset-password`.
 *
 * The answer is the same whether or not the email has an account, so the page
 * can't be used to find out who has signed up. Supabase itself answers both
 * the same way, so only errors that don't depend on the account (rate limit,
 * network) are shown. The public demo account is refused here (its password
 * is shared) and, whatever the browser does, by the demo auth guard on
 * `auth.users` (docs/deployment.md §13.2).
 */
export function ForgotPasswordForm() {
  const ids = useId();
  const searchParams = useSearchParams();
  const [email, setEmail] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // The callback sends a reset link that didn't work back here.
  const [retried, setRetried] = useState(false);
  const linkError = retried ? null : recoveryErrorMessage(searchParams);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setRetried(true);
    setError(null);
    if (isDemoEmail(email)) {
      setError(DEMO_RESET_REFUSED);
      return;
    }
    setSubmitting(true);
    try {
      const { error: err } = await createClient().auth.resetPasswordForEmail(email.trim(), {
        redirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(RESET_PASSWORD_PATH)}`,
      });
      if (err) {
        setError(err.status === 429 ? RESET_RATE_LIMITED : RESET_FAILED);
      } else {
        setSent(true);
      }
    } catch {
      setError(RESET_FAILED);
    } finally {
      setSubmitting(false);
    }
  }

  if (sent) {
    return (
      <div className="space-y-4">
        <p
          role="status"
          className="rounded-lg border border-border bg-muted/50 p-3 text-sm text-foreground"
        >
          {RESET_SENT_MESSAGE}
        </p>
        <p className="text-sm text-muted-foreground">
          No email after a few minutes? Check your spam folder, or{" "}
          <button
            type="button"
            className="font-medium link"
            onClick={() => {
              setSent(false);
              setError(null);
            }}
          >
            send another link
          </button>
          .
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {linkError && (
        <p
          role="alert"
          className="rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive"
        >
          {linkError}
        </p>
      )}
      <form onSubmit={onSubmit} className="space-y-4">
        <div className="space-y-1.5">
          <label htmlFor={`${ids}-email`} className={cn("block", labelClass)}>
            Email
          </label>
          <input
            id={`${ids}-email`}
            type="email"
            autoComplete="email"
            required
            placeholder={EMAIL_PLACEHOLDER}
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            className={cn(fieldClass, "w-full")}
          />
        </div>
        <button type="submit" disabled={submitting} className={cn(buttonVariants(), "w-full")}>
          {submitting ? "Sending link…" : "Send reset link"}
        </button>
      </form>
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
      <p className="text-center text-sm text-muted-foreground">
        Remembered it?{" "}
        <Link href="/sign-in" className="font-medium link">
          Sign in
        </Link>
      </p>
    </div>
  );
}
