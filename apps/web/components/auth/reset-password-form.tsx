"use client";

import { useId, useState } from "react";
import { useRouter } from "next/navigation";

import {
  MIN_PASSWORD_LENGTH,
  PASSWORD_HINT,
  PASSWORD_PLACEHOLDER,
} from "@/components/auth/password-rule";
import { buttonVariants } from "@/components/ui/button";
import { fieldClass, labelClass } from "@/components/ui/field";
import { DEFAULT_NEXT_PATH } from "@/lib/safe-next";
import { createClient } from "@/lib/supabase/browser";
import { cn } from "@/lib/utils";

export const PASSWORD_MISMATCH = "The passwords don't match.";
export const SAME_PASSWORD = "Choose a password different from your current one.";
export const RESET_SESSION_GONE =
  "Your reset link has expired. Request a new one to set your password.";
export const UPDATE_FAILED = "We couldn't update your password. Please try again.";

/** Supabase Auth error codes for `updateUser`, mapped to a short message. */
function updateErrorMessage(err: { code?: string; message?: string }): string {
  switch (err.code) {
    case "same_password":
      return SAME_PASSWORD;
    case "weak_password":
      return err.message || PASSWORD_HINT;
    case "session_not_found":
    case "session_expired":
    case "refresh_token_not_found":
      return RESET_SESSION_GONE;
    default:
      return UPDATE_FAILED;
  }
}

/**
 * The "set a new password" form on `/reset-password` (P7-F15). The page only
 * renders it for a signed-in, non-demo session (the one the recovery link
 * created); Supabase checks the session again on `updateUser`.
 */
export function ResetPasswordForm() {
  const router = useRouter();
  const ids = useId();
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    if (password !== confirm) {
      setError(PASSWORD_MISMATCH);
      return;
    }
    setSubmitting(true);
    try {
      const { error: err } = await createClient().auth.updateUser({ password });
      if (err) {
        setError(updateErrorMessage(err));
        setSubmitting(false);
        return;
      }
      router.push(DEFAULT_NEXT_PATH);
      router.refresh();
    } catch {
      setError(UPDATE_FAILED);
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-4">
      <form onSubmit={onSubmit} className="space-y-4">
        <div className="space-y-1.5">
          <label htmlFor={`${ids}-password`} className={cn("block", labelClass)}>
            New password
          </label>
          <input
            id={`${ids}-password`}
            type="password"
            autoComplete="new-password"
            minLength={MIN_PASSWORD_LENGTH}
            required
            placeholder={PASSWORD_PLACEHOLDER}
            aria-describedby={`${ids}-password-hint`}
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            className={cn(fieldClass, "w-full")}
          />
          <p id={`${ids}-password-hint`} className="text-xs text-muted-foreground">
            {PASSWORD_HINT}
          </p>
        </div>
        <div className="space-y-1.5">
          <label htmlFor={`${ids}-confirm`} className={cn("block", labelClass)}>
            Confirm new password
          </label>
          <input
            id={`${ids}-confirm`}
            type="password"
            autoComplete="new-password"
            minLength={MIN_PASSWORD_LENGTH}
            required
            placeholder={PASSWORD_PLACEHOLDER}
            aria-invalid={error === PASSWORD_MISMATCH ? true : undefined}
            value={confirm}
            onChange={(event) => setConfirm(event.target.value)}
            className={cn(fieldClass, "w-full")}
          />
        </div>
        <button type="submit" disabled={submitting} className={cn(buttonVariants(), "w-full")}>
          {submitting ? "Saving password…" : "Save new password"}
        </button>
      </form>
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}
