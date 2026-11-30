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
  const hasAuthCookie = request.cookies
    .getAll()
    .some((c) => c.name.startsWith("sb-") && c.name.includes("-auth-token"));
  if (!hasAuthCookie) return NextResponse.next();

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

export const config = {
  matcher: [
    // Everything except static assets, image optimizer, the OAuth callback
    // (which sets its own cookies) and common static files.
    "/((?!_next/static|_next/image|auth/callback|favicon.ico|manifest.webmanifest|robots.txt|sitemap.xml|brand/|placeholders/|.*\\.(?:svg|png|jpg|jpeg|gif|webp|avif|mp4|webm)$).*)",
  ],
};
