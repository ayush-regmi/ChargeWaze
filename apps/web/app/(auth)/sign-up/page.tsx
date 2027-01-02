import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

import { AuthForm } from "@/components/auth/auth-form";
import { AuthFrame } from "@/components/auth/auth-frame";
import { DemoSignIn } from "@/components/demo/demo-sign-in";
import { env } from "@/lib/env";

export const metadata: Metadata = { title: "Sign up" };

export default function SignUpPage() {
  const demo = env.demoCredentials;
  return (
    <AuthFrame screen="charging">
      <div className="space-y-8">
        <div className="space-y-1 text-center">
          <h1 className="text-2xl font-semibold tracking-tight">Create your ChargeWaze account</h1>
          <p className="text-sm text-muted-foreground">
            Plan trips, find chargers your car can use and see how much battery
            each drive uses.
          </p>
          <p className="text-sm text-muted-foreground">
            Accounts are invite-only for now: a new account can&apos;t use the
            app until it&apos;s approved.
          </p>
        </div>
        <Suspense>
          <AuthForm
            mode="sign-up"
            googleEnabled={env.googleAuthEnabled}
            appleEnabled={env.appleAuthEnabled}
          />
        </Suspense>
        <p className="text-center text-sm text-muted-foreground">
          Already have an account?{" "}
          <Link href="/sign-in" className="font-medium link">
            Sign in
          </Link>
        </p>
        {demo && <DemoSignIn email={demo.email} password={demo.password} />}
      </div>
    </AuthFrame>
  );
}
