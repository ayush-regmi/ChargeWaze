import { type NextRequest, NextResponse } from "next/server";
import { createServerClient } from "@supabase/ssr";

import { env } from "@/lib/env";

/**
 * Keeps Supabase session cookies fresh and redirects signed-out users away
 * from authenticated app routes (everything except the landing page at `/`
 * and the auth pages). Follows the pattern in the Supabase +
 * Next.js App Router guide.
 */
export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request });

  const supabase = createServerClient(env.supabaseUrl, env.supabaseAnonKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) =>
          request.cookies.set(name, value),
        );
        response = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) =>
          response.cookies.set(name, value, options),
        );
      },
    },
  });

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { pathname } = request.nextUrl;
  const isAuthPage =
    pathname.startsWith("/sign-in") || pathname.startsWith("/sign-up");
  const isAuthHandler = pathname.startsWith("/auth/");
  // The landing page (P7-D7) is public. Its CTAs go to /sign-in and
  // /sign-up, which send a signed-in user on to /dashboard (below).
  const isLanding = pathname === "/";
  const isRecoveryPage = pathname.startsWith("/forgot-password") || pathname.startsWith("/reset-password");
  // The static sample trip (P7-F16) is public: the demo's fallback page.
  const isSampleTrip = pathname === "/sample-trip";

  if (!user && !isAuthPage && !isAuthHandler && !isLanding && !isRecoveryPage && !isSampleTrip) {
    const url = request.nextUrl.clone();
    url.pathname = "/sign-in";
    url.searchParams.set("next", pathname);
    return NextResponse.redirect(url);
  }

  if (user && isAuthPage) {
    const url = request.nextUrl.clone();
    url.pathname = "/dashboard";
    url.search = "";
    return NextResponse.redirect(url);
  }

  return response;
}

export const config = {
  // Skip Next internals and static assets. The matcher is what the Supabase
  // SSR guide recommends.
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)).*)"],
};
