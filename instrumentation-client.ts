import posthog from "posthog-js";

/**
 * PostHog client init — Next.js automatically runs any
 * instrumentation-client.ts at the project root before the app hydrates
 * (App Router convention, no manual <script> needed).
 *
 * NEXT_PUBLIC_POSTHOG_KEY / NEXT_PUBLIC_POSTHOG_HOST come from the
 * PostHog project settings (Project API key + region host, e.g.
 * https://us.i.posthog.com or https://eu.i.posthog.com). Set them in
 * Vercel's project Environment Variables the same way
 * SUPABASE_SERVICE_ROLE_KEY was added — see that setup for the steps.
 *
 * If the key isn't set (e.g. local dev without .env.local, or before the
 * account is created), init() no-ops rather than throwing — every
 * posthog.capture() call elsewhere in the app is then just a silent
 * no-op instead of breaking the page.
 */
const POSTHOG_KEY = process.env.NEXT_PUBLIC_POSTHOG_KEY;

// Speed: start analytics once the browser is idle instead of before the
// app hydrates, so it never delays the first paint or the page becoming
// tappable. The landing page view is captured on load.
function initPostHog() {
  if (!POSTHOG_KEY) return;
  posthog.init(POSTHOG_KEY, {
    api_host: process.env.NEXT_PUBLIC_POSTHOG_HOST || "https://us.i.posthog.com",
    // Page views are captured manually (components/analytics/PostHogPageView.tsx)
    // because App Router navigations aren't full page loads.
    capture_pageview: false,
    capture_pageleave: true,
    person_profiles: "identified_only",
    loaded: (ph) => {
      ph.capture("$pageview", { $current_url: window.location.href });
    },
  });
}

if (POSTHOG_KEY && typeof window !== "undefined") {
  const ric = (window as Window & { requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number })
    .requestIdleCallback;
  if (ric) ric(initPostHog, { timeout: 3000 });
  else window.setTimeout(initPostHog, 1500);
}
