import type { MetadataRoute } from "next";
import { SITE_DESCRIPTION, SITE_NAME } from "@/lib/site";

// Makes /manifest.webmanifest so mobile browsers and installed shortcuts know
// the site's name, theme colour, and app icons.

// Built ahead of time into out/manifest.webmanifest for static export.
export const dynamic = "force-static";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: SITE_NAME,
    short_name: "Luke CS",
    description: SITE_DESCRIPTION,
    start_url: "/",
    display: "standalone",
    background_color: "#070d19",
    theme_color: "#070d19",
    icons: [
      {
        src: "/avatar-head-192.png",
        sizes: "192x192",
        type: "image/png",
      },
      {
        src: "/avatar-head-180.png",
        sizes: "180x180",
        type: "image/png",
      },
    ],
  };
}
