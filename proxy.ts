import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

/**
 * Session refresh (Next 16 "Proxy", formerly Middleware).
 *
 * Supabase access tokens expire after ~1h. Server Components can read
 * cookies but cannot write them, so without this a server-rendered page
 * (e.g. real-profile-server) would keep seeing an expired token until the
 * browser client happened to refresh it. Here we call `getUser()` once per
 * request, which refreshes the token if needed and writes the new cookies
 * onto both the forwarded request and the response.
 *
 * Deliberately does no authorization or redirects — access control stays
 * in RLS / RPCs and the page-level guards.
 */
export async function proxy(request: NextRequest) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anonKey) return NextResponse.next();

  // Skip the network round trip for visitors who have never signed in.
  const authCookies = request.cookies
    .getAll()
    .filter((c) => /^sb-.+-auth-token(\.\d+)?$/.test(c.name));
  if (authCookies.length === 0) return NextResponse.next();

  // Speed: only talk to Supabase when the access token is close to
  // expiring. Reading the expiry from the session cookie is local and
  // instant; calling getUser() on every request added a full network
  // round trip before EVERY page, even pre-built ones.
  const expiresAt = sessionExpiry(authCookies);
  if (expiresAt && expiresAt - Date.now() / 1000 > REFRESH_MARGIN_SECONDS) {
    return NextResponse.next();
  }

  let response = NextResponse.next({ request });

  const supabase = createServerClient(url, anonKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) =>
          response.cookies.set(name, value, options)
        );
      },
    },
  });

  try {
    await supabase.auth.getUser();
  } catch {
    // Never block a page render on an auth hiccup.
  }

  return response;
}

const REFRESH_MARGIN_SECONDS = 5 * 60;

/** expires_at (unix seconds) from the Supabase session cookie, which may
 * be split into chunks (name.0, name.1, …) and is stored as
 * "base64-<base64url JSON>" (or raw JSON in older versions). */
function sessionExpiry(cookies: { name: string; value: string }[]): number | null {
  try {
    const raw = [...cookies]
      .sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }))
      .map((c) => c.value)
      .join("");
    const json = raw.startsWith("base64-")
      ? atob(raw.slice(7).replace(/-/g, "+").replace(/_/g, "/"))
      : decodeURIComponent(raw);
    const exp = JSON.parse(json)?.expires_at;
    return typeof exp === "number" ? exp : null;
  } catch {
    return null; // unknown format → fall back to a normal refresh
  }
}

export const config = {
  matcher: [
    // Everything except static assets, image optimizer, the OAuth callback
    // (which sets its own cookies) and common static files.
    "/((?!_next/static|_next/image|auth/callback|favicon.ico|manifest.webmanifest|robots.txt|sitemap.xml|brand/|placeholders/|.*\\.(?:svg|png|jpg|jpeg|gif|webp|avif|mp4|webm)$).*)",
  ],
};
