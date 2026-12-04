import { NextResponse, type NextRequest } from "next/server";
import type { EmailOtpType } from "@supabase/supabase-js";

import { RESET_PASSWORD_PATH, recoveryErrorUrl, signInErrorUrl } from "@/lib/auth-error";
import { safeNextPath } from "@/lib/safe-next";
import { createClient } from "@/lib/supabase/server";

// The email link types `verifyOtp` accepts. `type` comes from the URL, so
// anything else is refused before it reaches Supabase.
const EMAIL_OTP_TYPES: ReadonlySet<string> = new Set<EmailOtpType>([
  "signup",
  "invite",
  "magiclink",
  "recovery",
  "email_change",
  "email",
]);

/**
 * Handles the redirect from Supabase after OAuth, an email confirmation or a
 * password-recovery link, then forwards the user to ``next``:
 *
 * - ``code`` (the PKCE flow, Supabase's default email links and OAuth) is
 *   exchanged for a session cookie;
 * - ``token_hash`` + ``type`` (an email template that links here directly,
 *   see docs/deployment.md §2) is verified with ``verifyOtp``. That works in
 *   any browser, not only the one that asked for the link.
 *
 * A recovery link (``type=recovery`` or ``next=/reset-password``, P7-F15)
 * always lands on ``/reset-password``, and if it fails the user goes to
 * ``/forgot-password`` to ask for a new one. Any other failure goes back to
 * ``/sign-in`` with ``error`` / ``error_code`` so the page can explain.
 */
export async function GET(request: NextRequest) {
  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  const tokenHash = url.searchParams.get("token_hash");
  const type = url.searchParams.get("type");
  const otpType = type && EMAIL_OTP_TYPES.has(type) ? (type as EmailOtpType) : null;

  const requested = safeNextPath(url.searchParams.get("next"));
  const recovery =
    otpType === "recovery" || new URL(requested, url.origin).pathname === RESET_PASSWORD_PATH;
  const next = recovery ? RESET_PASSWORD_PATH : requested;

  const fail = (error: string | null, errorCode: string | null | undefined) =>
    NextResponse.redirect(
      recovery
        ? recoveryErrorUrl(url.origin, { error, code: errorCode })
        : signInErrorUrl(url.origin, { error, code: errorCode }, next),
    );

  const providerError = url.searchParams.get("error");
  const providerCode = url.searchParams.get("error_code");
  if (!code && !tokenHash && (providerError || providerCode)) {
    return fail(providerError, providerCode);
  }

  if (code || tokenHash) {
    const supabase = await createClient();
    if (code) {
      const { error } = await supabase.auth.exchangeCodeForSession(code);
      if (error) return fail("exchange_failed", error.code);
    } else if (otpType) {
      const { error } = await supabase.auth.verifyOtp({ type: otpType, token_hash: tokenHash! });
      if (error) return fail("verify_failed", error.code);
    } else {
      return fail("invalid_request", null);
    }
  } else if (recovery) {
    // A recovery redirect with nothing to verify: the link was cut short.
    return fail("invalid_request", null);
  }

  return NextResponse.redirect(new URL(next, url.origin));
}
