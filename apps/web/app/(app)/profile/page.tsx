import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";

import { SignOutButton } from "@/components/auth/sign-out-button";
import { AccountCard } from "@/components/profile/account-card";
import { DeleteAccount } from "@/components/profile/delete-account";
import { PreferencesEditor } from "@/components/profile/preferences-editor";
import { PrivacyPanel } from "@/components/profile/privacy-panel";
import { getTheme } from "@/components/theme/get-theme";
import { ThemePicker } from "@/components/theme/theme-picker";
import { PageHeader } from "@/components/ui/page-header";
import { createApi } from "@/lib/api";
import { createClient as createSupabaseClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Profile" };

export default function ProfilePage() {
  return (
    <Suspense
      fallback={<p className="text-sm text-muted-foreground">Loading profile…</p>}
    >
      <ProfileDetails />
    </Suspense>
  );
}

async function ProfileDetails() {
  await connection();
  const supabase = await createSupabaseClient();
  const {
    data: { session },
  } = await supabase.auth.getSession();

  if (!session) {
    redirect("/sign-in");
  }

  const api = createApi({ accessToken: session.access_token });
  const [{ data: me, error }, { data: privacy }] = await Promise.all([
    api.GET("/api/v1/me"),
    api.GET("/api/v1/me/privacy"),
  ]);

  if (!me) {
    const detail = error ? JSON.stringify(error) : "unknown error";
    return (
      <section className="mx-auto max-w-2xl space-y-4">
        <h1 className="text-2xl font-semibold">Profile</h1>
        <p className="text-sm text-destructive">Backend request failed: {detail}</p>
      </section>
    );
  }

  const createdAt = new Date(me.created_at).toLocaleString();
  const theme = await getTheme();
  const card = "space-y-3 rounded-lg border border-border bg-background p-6";

  return (
    <section className="mx-auto max-w-5xl space-y-6">
      <PageHeader
        title="Profile"
        description="Your account, appearance and the defaults the trip planner uses."
      />
      <div className="grid items-start gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <AccountCard
            displayName={me.display_name ?? null}
            email={me.email ?? null}
            profileId={me.id}
            createdAt={createdAt}
          />
        </div>
        <section aria-label="Appearance" className={card}>
          <h2 className="text-sm font-medium">Appearance</h2>
          <p className="text-sm text-muted-foreground">
            Light, dark, or follow your device. Saved in this browser.
          </p>
          <ThemePicker initial={theme} />
        </section>
      </div>
      <PreferencesEditor preferences={me.preferences} />
      {privacy ? <PrivacyPanel privacy={privacy} /> : null}
      <div className="grid gap-6 lg:grid-cols-3">
        <section aria-label="Sign out" className={card}>
          <h2 className="text-sm font-medium">Sign out</h2>
          <p className="text-sm text-muted-foreground">Sign out of ChargeWaze on this device.</p>
          <SignOutButton />
        </section>
        <div className="lg:col-span-2">
          <DeleteAccount />
        </div>
      </div>
    </section>
  );
}
