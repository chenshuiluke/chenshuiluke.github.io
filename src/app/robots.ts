import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/site";

// Makes /robots.txt: tells search engines they can index the whole site and
// where to find the sitemap.

// Built ahead of time into out/robots.txt for static GitHub Pages export.
export const dynamic = "force-static";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
      },
    ],
    sitemap: `${SITE_URL}/sitemap.xml`,
    host: SITE_URL,
  };
}
