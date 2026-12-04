import type { Metadata } from "next";
import { Suspense } from "react";

import { AuthFrame } from "@/components/auth/auth-frame";
import { AuthHeading, ResetPasswordGate } from "@/components/auth/reset-password-gate";

export const metadata: Metadata = { title: "Reset password" };

/**
 * Where a password-recovery link lands (P7-F15, P7-D12), after
 * `/auth/callback` has turned it into a session. `proxy.ts` lets this page
 * through signed out too, so an expired or already-used link (no session)
 * gets an explanation and a way to ask for a new one instead of the sign-in
 * page. The shared demo account can't change its password.
 */
export default function ResetPasswordPage() {
  return (
    <AuthFrame screen="planner">
      <Suspense fallback={<AuthHeading title="Set a new password" />}>
        <ResetPasswordGate />
      </Suspense>
    </AuthFrame>
  );
}
