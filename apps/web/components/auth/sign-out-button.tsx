import { LogOut } from "lucide-react";

import { Button } from "@/components/ui/button";

/** Posts to the sign-out route, which ends the Supabase session. Solid red (ADR 0014). */
export function SignOutButton() {
  return (
    <form action="/auth/sign-out" method="post">
      <Button type="submit" variant="destructive">
        <LogOut aria-hidden />
        Sign out
      </Button>
    </form>
  );
}
