import type { Metadata } from "next";
import { Suspense } from "react";
import "./globals.css";
import { AuthProvider } from "@/lib/auth-context";
import { VerificationRequiredInterstitial } from "@/components/auth/VerificationRequiredInterstitial";
import { CompleteProfileBanner } from "@/components/auth/CompleteProfileBanner";
import { AuthErrorBanner } from "@/components/auth/AuthErrorBanner";
import { PostHogPageView } from "@/components/analytics/PostHogPageView";
import { WhatsAppSupportButton } from "@/components/WhatsAppSupportButton";
import { getSiteSetting } from "@/lib/site-settings-server";
import { SITE_URL } from "@/lib/site";

const TITLE = "GoTogether — Don't just travel. Find your people.";
const DESCRIPTION =
  "Join trips already being planned, find travel partners heading your way, and chat before you go. Weekend escapes, Himalayan treks and beach breaks across India.";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: TITLE,
    template: "%s",
  },
  description: DESCRIPTION,
  icons: {
    icon: "/favicon.ico",
  },
  manifest: "/manifest.webmanifest",
  openGraph: {
    type: "website",
    siteName: "GoTogether",
    title: TITLE,
    description: DESCRIPTION,
    url: SITE_URL,
    // Share image comes from app/opengraph-image.tsx (and per-trip
    // app/trips/[id]/opengraph-image.tsx).
  },
  twitter: {
    card: "summary_large_image",
    title: TITLE,
    description: DESCRIPTION,
  },
};

export default async function RootLayout({ children }: LayoutProps<"/">) {
  const whatsappNumber = await getSiteSetting("whatsapp_support_number");

  return (
    <html lang="en" className="h-full antialiased">
      <head>
        {/* Google Sans Text + Roboto, per the approved design docs' own
            <link> tags. Loaded at runtime (not next/font/google) since the
            build sandbox has no network access to fonts.googleapis.com;
            browsers fetch these normally. */}
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link
          rel="preconnect"
          href="https://fonts.gstatic.com"
          crossOrigin="anonymous"
        />
        <link
          href="https://fonts.googleapis.com/css2?family=Google+Sans+Text:wght@400;500;700&family=Roboto:wght@400;500;700&display=swap"
          rel="stylesheet"
        />
        {/* Scroll-reveal content starts hidden until JS marks it visible —
            keep it readable for visitors without JavaScript. */}
        <noscript>
          <style>{`.reveal{opacity:1!important;transform:none!important}`}</style>
        </noscript>
      </head>
      <body className="min-h-full flex flex-col">
        <Suspense fallback={null}>
          <PostHogPageView />
        </Suspense>
        <AuthProvider>
          <AuthErrorBanner />
          <CompleteProfileBanner />
          {children}
          <VerificationRequiredInterstitial />
        </AuthProvider>
        <WhatsAppSupportButton phoneNumber={whatsappNumber} />
      </body>
    </html>
  );
}
