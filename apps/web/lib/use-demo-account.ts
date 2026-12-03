"use client";

import { useEffect, useState } from "react";

import { isDemoEmail } from "@/lib/demo";
import { env } from "@/lib/env";
import { createClient } from "@/lib/supabase/browser";

/**
 * Whether the signed-in user is the shared public demo account, for client
 * components (the server side is `sessionIsDemo`). `null` while the session
 * is read. Display and browser-only behaviour only: the API enforces the demo
 * account's rules by its user ID.
 */
export function useIsDemoAccount(): boolean | null {
  const configured = env.demoCredentials !== null;
  const [demo, setDemo] = useState<boolean | null>(configured ? null : false);

  useEffect(() => {
    if (!configured) return;
    let live = true;
    createClient()
      .auth.getSession()
      .then(({ data }) => {
        if (live) setDemo(isDemoEmail(data.session?.user.email));
      })
      .catch(() => {
        if (live) setDemo(false);
      });
    return () => {
      live = false;
    };
  }, [configured]);

  return demo;
}
