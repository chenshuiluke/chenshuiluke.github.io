import { notFound } from "next/navigation";
import Link from "next/link";
import type { Metadata } from "next";
import { listedPosts, listedTags } from "@/content";
import { PostCardGrid } from "@/components/Blog/PostCardGrid";
import { TagPill } from "@/components/Blog/TagPill";
import { buildTagPageJsonLd, serializeJsonLd } from "@/components/Blog/blog-jsonld";
import { OG_IMAGE, SITE_NAME } from "@/lib/site";
import styles from "../../blog.module.css";

// The page for one tag, at /blog/tags/<tag>: every post that carries the tag.
//
// The site is built ahead of time as plain files, so Next.js has to be told
// which pages exist. `generateStaticParams` gives it the list: one per tag.

type PageAddress = { tag: string };

export function generateStaticParams(): PageAddress[] {
  return listedTags.map((tag) => ({ tag }));
}

export async function generateMetadata({ params }: { params: Promise<PageAddress> }): Promise<Metadata> {
  const { tag } = await params;
  const tagPath = `/blog/tags/${encodeURIComponent(tag)}`;
  const title = `#${tag} — Blog`;
  const description = `Field notes and essays tagged #${tag} by ${SITE_NAME}.`;
  return {
    title,
    description,
    alternates: {
      canonical: tagPath,
      types: { "application/rss+xml": "/rss.xml" },
    },
    openGraph: {
      type: "website",
      siteName: SITE_NAME,
      locale: "en_US",
      title: `${title} — ${SITE_NAME}`,
      description,
      url: tagPath,
      images: [OG_IMAGE],
    },
    twitter: {
      card: "summary_large_image",
      title: `${title} — ${SITE_NAME}`,
      description,
      images: [OG_IMAGE.url],
    },
  };
}

export default async function TagPage({ params }: { params: Promise<PageAddress> }) {
  const { tag } = await params;
  const postsWithTag = listedPosts.filter((post) => post.tags.includes(tag));
  if (postsWithTag.length === 0) {
    notFound();
  }
  const postCount = postsWithTag.length === 1 ? "1 essay" : `${postsWithTag.length} essays`;
  const jsonLd = serializeJsonLd(buildTagPageJsonLd(tag, postsWithTag));

  return (
    <main className={styles.page}>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: jsonLd }}
      />
      <div className={styles.backRow}>
        <Link href="/blog" className={`pixel-chip ${styles.back}`}>
          <span className={styles.backArrow} aria-hidden="true">←</span>
          Back to blog
        </Link>
      </div>

      <header className={styles.header}>
        <div className={`pixel-chip ${styles.kickerChip}`}>
          <span className={styles.kickerStar} aria-hidden="true">✦</span>
          Topic archive
        </div>
        <div className={styles.tagTitleRow}>
          <h1 className={`title-screen ${styles.title}`}>#{tag}</h1>
          <p className={styles.postCount}>{postCount}</p>
        </div>
        {listedTags.length > 1 && (
          <nav className={styles.tagSwitcher} aria-label="Switch topic">
            <ul className={styles.tagSwitcherList}>
              {listedTags.map((listedTag) => (
                <li key={listedTag}>
                  <TagPill tag={listedTag} active={listedTag === tag} />
                </li>
              ))}
            </ul>
          </nav>
        )}
      </header>

      <PostCardGrid posts={postsWithTag} />
    </main>
  );
}
