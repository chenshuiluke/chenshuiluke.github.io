import type { MetadataRoute } from "next";
import { listedPosts, listedTags } from "@/content";
import { SITE_URL } from "@/lib/site";

// Makes /sitemap.xml: the list of this site's pages that search engines read.
// Includes the home page, blog index, every published post, and every tag page.

// The site is built ahead of time as plain files. This tells Next.js to make
// the sitemap then too, instead of when somebody asks for it.
export const dynamic = "force-static";

export default function sitemap(): MetadataRoute.Sitemap {
  const latestPost = listedPosts[0];
  const latestDate = latestPost ? (latestPost.updated ?? latestPost.date) : undefined;

  const postPages: MetadataRoute.Sitemap = listedPosts.map((post) => ({
    url: `${SITE_URL}${post.permalink}`,
    lastModified: post.updated ?? post.date,
    changeFrequency: "monthly",
    priority: 0.8,
  }));

  const tagPages: MetadataRoute.Sitemap = listedTags.map((tag) => ({
    url: `${SITE_URL}/blog/tags/${encodeURIComponent(tag)}`,
    lastModified: latestDate,
    changeFrequency: "monthly",
    priority: 0.5,
  }));

  return [
    {
      url: SITE_URL,
      lastModified: latestDate,
      changeFrequency: "weekly",
      priority: 1,
    },
    {
      url: `${SITE_URL}/blog`,
      lastModified: latestDate,
      changeFrequency: "weekly",
      priority: 0.9,
    },
    ...postPages,
    ...tagPages,
  ];
}
