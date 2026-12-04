import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

import { AuthForm } from "@/components/auth/auth-form";
import { AuthFrame } from "@/components/auth/auth-frame";
import { DemoSignIn } from "@/components/demo/demo-sign-in";
import { env } from "@/lib/env";

export const metadata: Metadata = { title: "Sign in" };

export default function SignInPage() {
  const demo = env.demoCredentials;
  return (
    <AuthFrame screen="planner">
      <div className="space-y-8">
        <div className="space-y-1 text-center">
          <h1 className="text-2xl font-semibold tracking-tight">Sign in to ChargeWaze</h1>
          <p className="text-sm text-muted-foreground">
            Use your email and password or a social provider.
          </p>
        </div>
        <Suspense>
          <AuthForm
            mode="sign-in"
            googleEnabled={env.googleAuthEnabled}
            appleEnabled={env.appleAuthEnabled}
          />
        </Suspense>
        <p className="text-center text-sm text-muted-foreground">
          No account?{" "}
          <Link href="/sign-up" className="font-medium link">
            Create one
          </Link>
        </p>
        {demo && <DemoSignIn email={demo.email} password={demo.password} />}
      </div>
    </AuthFrame>
  );
}
