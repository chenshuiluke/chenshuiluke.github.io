import type { MetadataRoute } from "next";
import { listedPosts } from "@/content";
import { SITE_URL } from "@/lib/site";

// Makes /sitemap.xml: the list of this site's pages that search engines read.

// The site is built ahead of time as plain files. This tells Next.js to make
// the sitemap then too, instead of when somebody asks for it.
export const dynamic = "force-static";

export default function sitemap(): MetadataRoute.Sitemap {
  const postPages = listedPosts.map((post) => ({
    url: `${SITE_URL}${post.permalink}`,
    lastModified: post.updated ?? post.date,
  }));
  return [{ url: SITE_URL }, { url: `${SITE_URL}/blog` }, ...postPages];
}
