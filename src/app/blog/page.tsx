import type { Metadata } from "next";
import { listedPosts, listedTags } from "@/content";
import type { Post } from "@/content";
import { BlogArchiveExplorer } from "@/components/Blog/BlogArchiveExplorer";
import { buildBlogIndexJsonLd, serializeJsonLd } from "@/components/Blog/blog-jsonld";
import type { PostPreview } from "@/components/Blog/PostCard";
import { TagPill } from "@/components/Blog/TagPill";
import { OG_IMAGE, SITE_NAME } from "@/lib/site";
import styles from "./blog.module.css";

// The blog's front page, at /blog: an editorial header, static topic archive
// chips, and an interactive quick-filter explorer with featured showcase.

const BLOG_DESCRIPTION = "Field notes on fragrance, code, games, anime and photography.";

export const metadata: Metadata = {
  title: "Blog",
  description: BLOG_DESCRIPTION,
  alternates: {
    canonical: "/blog",
    types: { "application/rss+xml": "/rss.xml" },
  },
  openGraph: {
    type: "website",
    siteName: SITE_NAME,
    locale: "en_US",
    title: `Blog — ${SITE_NAME}`,
    description: BLOG_DESCRIPTION,
    url: "/blog",
    images: [OG_IMAGE],
  },
  twitter: {
    card: "summary_large_image",
    title: `Blog — ${SITE_NAME}`,
    description: BLOG_DESCRIPTION,
    images: [OG_IMAGE.url],
  },
};

const QUICK_TAG_LIMIT = 5;

function toPostPreview(post: Post): PostPreview {
  return {
    slug: post.slug,
    permalink: post.permalink,
    title: post.title,
    summary: post.summary,
    date: post.date,
    readingTime: post.readingTime,
    tags: post.tags,
    cover: post.cover,
  };
}

function selectQuickTags(posts: Post[]): string[] {
  const counts = new Map<string, number>();
  for (const post of posts) {
    for (const tag of post.tags) {
      counts.set(tag, (counts.get(tag) ?? 0) + 1);
    }
  }
  return Array.from(counts.entries())
    .sort((first, second) => {
      if (second[1] !== first[1]) {
        return second[1] - first[1];
      }
      return first[0].localeCompare(second[0]);
    })
    .slice(0, QUICK_TAG_LIMIT)
    .map(([tag]) => tag);
}

export default function BlogIndex() {
  const postPreviews = listedPosts.map(toPostPreview);
  const quickTags = selectQuickTags(listedPosts);
  const jsonLd = serializeJsonLd(buildBlogIndexJsonLd(listedPosts));

  return (
    <main className={styles.page}>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: jsonLd }}
      />
      <header className={styles.indexHeader}>
        <div className={`pixel-chip ${styles.kickerChip}`}>
          <span className={styles.kickerStar} aria-hidden="true">✦</span>
          Field Notes
        </div>
        <h1 className={`title-screen ${styles.title}`}>
          Perfume notes and <em>patch notes.</em>
        </h1>
        <p className={styles.deck}>
          Fragrance, code, games, anime, and photography — plus the small
          rituals that tie it all together.
        </p>
        {listedTags.length > 0 && (
          <nav className={styles.tagNav} aria-label="Browse topic archive pages">
            <ul className={styles.tagBar}>
              {listedTags.map((tag) => (
                <li key={tag}>
                  <TagPill tag={tag} />
                </li>
              ))}
            </ul>
          </nav>
        )}
      </header>

      <BlogArchiveExplorer posts={postPreviews} quickTags={quickTags} />
    </main>
  );
}
