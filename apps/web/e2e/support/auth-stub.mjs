/**
 * Minimal stand-in for Supabase Auth, for the Playwright suite only.
 *
 * Serves `GET /auth/v1/user` (what `supabase.auth.getUser()` calls from
 * `proxy.ts`) and `GET /health` (Playwright's readiness probe). For password
 * recovery (P7-F15) it also answers `POST /auth/v1/recover`
 * (`resetPasswordForEmail`, always 200 like Supabase, which never says
 * whether the account exists) and `PUT /auth/v1/user` (`updateUser`, which
 * applies Supabase's 8-character minimum and changes nothing). For the demo
 * buttons (P7-F16) it answers a password sign-in
 * (`POST /auth/v1/token?grant_type=password`) as `E2E_DEMO_USER` only. Every
 * other path is a 404, so an unexpected Auth call fails loudly instead of
 * passing.
 */
import { createServer } from "node:http";

import {
  AUTH_STUB_PORT,
  E2E_DEMO_USER,
  passwordSession,
  supabaseUser,
  verifyJwt,
} from "./e2e-auth.mjs";

// The recovery calls come from the browser (the web app's origin), so the
// stub answers CORS like Supabase does.
const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, OPTIONS",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info, x-supabase-api-version",
};

function send(res, status, body) {
  res.writeHead(status, { "Content-Type": "application/json", ...CORS });
  res.end(JSON.stringify(body));
}

/** The verified claims of the request's bearer token, or null. */
function bearerClaims(req) {
  const auth = req.headers.authorization ?? "";
  const token = auth.startsWith("Bearer ") ? auth.slice("Bearer ".length) : "";
  return token ? verifyJwt(token) : null;
}

const BAD_JWT = { code: 401, error_code: "bad_jwt", msg: "invalid JWT" };

function readJson(req) {
  return new Promise((resolve) => {
    let body = "";
    req.on("data", (chunk) => (body += chunk));
    req.on("end", () => {
      try {
        resolve(JSON.parse(body || "{}"));
      } catch {
        resolve({});
      }
    });
  });
}

const server = createServer(async (req, res) => {
  const { pathname, searchParams } = new URL(req.url ?? "/", "http://stub");

  if (req.method === "OPTIONS") {
    res.writeHead(204, CORS);
    return res.end();
  }

  // supabase.auth.signInWithPassword() from the browser (the demo buttons).
  if (
    req.method === "POST" &&
    pathname === "/auth/v1/token" &&
    searchParams.get("grant_type") === "password"
  ) {
    const body = await readJson(req);
    if (body.email !== E2E_DEMO_USER.email || body.password !== E2E_DEMO_USER.password) {
      return send(res, 400, {
        code: 400,
        error_code: "invalid_credentials",
        msg: "Invalid login credentials",
      });
    }
    return send(res, 200, passwordSession(E2E_DEMO_USER));
  }

  if (req.method === "GET" && pathname === "/health") {
    return send(res, 200, { status: "ok" });
  }

  if (req.method === "GET" && pathname === "/auth/v1/user") {
    const claims = bearerClaims(req);
    if (!claims) return send(res, 401, BAD_JWT);
    return send(res, 200, supabaseUser(claims));
  }

  if (req.method === "POST" && pathname === "/auth/v1/recover") {
    await readJson(req);
    return send(res, 200, {});
  }

  if (req.method === "PUT" && pathname === "/auth/v1/user") {
    const claims = bearerClaims(req);
    if (!claims) return send(res, 401, BAD_JWT);
    const { password } = await readJson(req);
    if (typeof password !== "string" || password.length < 8) {
      return send(res, 422, {
        code: 422,
        error_code: "weak_password",
        msg: "Password should be at least 8 characters.",
        weak_password: { reasons: ["length"] },
      });
    }
    return send(res, 200, supabaseUser(claims));
  }

  console.error(`[auth-stub] unexpected ${req.method} ${pathname}`);
  return send(res, 404, { code: 404, msg: "not stubbed" });
});

server.listen(AUTH_STUB_PORT, "127.0.0.1", () => {
  console.log(`[auth-stub] listening on 127.0.0.1:${AUTH_STUB_PORT}`);
});
