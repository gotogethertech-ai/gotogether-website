import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/site";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: [
          "/admin",
          "/admin/",
          "/api/",
          "/settings",
          "/messages",
          "/notifications",
          "/my-trips",
          "/saved-trips",
          "/profile/edit",
          "/create-trip",
          "/access-denied",
          "/travel-partners/mine",
          "/travel-partners/new",
        ],
      },
    ],
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
