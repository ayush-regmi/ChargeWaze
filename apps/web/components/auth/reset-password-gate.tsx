import Link from "next/link";
import { connection } from "next/server";
import type { ReactNode } from "react";

import { ResetPasswordForm } from "@/components/auth/reset-password-form";
import { buttonVariants } from "@/components/ui/button";
import { isDemoEmail } from "@/lib/demo";
import { createClient } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";

/**
 * What `/reset-password` shows, from the session the recovery link created
 * (P7-F15): no session (expired, used or hand-typed link) explains and links
 * to `/forgot-password`; the shared demo account is refused; anyone else gets
 * the new-password form. Server-side, so the right state renders first time.
 */
export async function ResetPasswordGate() {
  await connection();
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return (
      <Panel
        title="This link has expired or is invalid"
        description="Reset links work once and expire after a while. Request a new one to set your password."
      >
        <Link href="/forgot-password" className={cn(buttonVariants(), "w-full")}>
          Request a new link
        </Link>
        <p className="text-center text-sm text-muted-foreground">
          Remembered it?{" "}
          <Link href="/sign-in" className="font-medium link">
            Sign in
          </Link>
        </p>
      </Panel>
    );
  }

  if (isDemoEmail(user.email)) {
    return (
      <Panel
        title="The demo account's password can't be changed"
        description="It's shared by everyone exploring ChargeWaze. Create your own account to choose a password."
      >
        <Link href="/dashboard" className={cn(buttonVariants(), "w-full")}>
          Back to the demo
        </Link>
      </Panel>
    );
  }

  return (
    <Panel
      title="Set a new password"
      description={user.email ? `For ${user.email}.` : undefined}
    >
      <ResetPasswordForm />
    </Panel>
  );
}

export function AuthHeading({ title, description }: { title: string; description?: string }) {
  return (
    <div className="space-y-1 text-center">
      <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
      {description && <p className="text-sm text-muted-foreground">{description}</p>}
    </div>
  );
}

function Panel({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children: ReactNode;
}) {
  return (
    <div className="space-y-8">
      <AuthHeading title={title} description={description} />
      <div className="space-y-4">{children}</div>
    </div>
  );
}
