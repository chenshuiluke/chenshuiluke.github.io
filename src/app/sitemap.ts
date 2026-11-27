import type { MetadataRoute } from "next";
import { posts } from "@/content";
import { SITE_URL } from "@/lib/site";

export const dynamic = "force-static";

export default function sitemap(): MetadataRoute.Sitemap {
  const published = posts.filter((post) => !post.draft);
  return [
    { url: SITE_URL },
    { url: `${SITE_URL}/blog` },
    ...published.map((post) => ({
      url: `${SITE_URL}${post.permalink}`,
      lastModified: post.updated ?? post.date,
    })),
  ];
}
