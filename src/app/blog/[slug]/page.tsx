import { notFound } from "next/navigation";
import Link from "next/link";
import Image from "next/image";
import type { Metadata } from "next";
import { listedPosts, postsWithPages } from "@/content";
import { Mdx } from "@/components/Blog/Mdx";
import { TagPill } from "@/components/Blog/TagPill";
import { ReadingProgress } from "@/components/Blog/ReadingProgress";
import { ReadingHud } from "@/components/Blog/ReadingHud";
import { BackToTop } from "@/components/Blog/BackToTop";
import { buildBlogPostingJsonLd, serializeJsonLd } from "@/components/Blog/blog-jsonld";
import { AuthorCard } from "@/components/Blog/AuthorCard";
import { ContinueReading } from "@/components/Blog/ContinueReading";
import { PostPlanet } from "@/components/Blog/PostPlanet";
import { formatDate } from "@/lib/format-date";
import { OG_IMAGE, SITE_NAME } from "@/lib/site";
import styles from "../blog.module.css";

// The page for one blog post, at /blog/<slug>. The "slug" is the short name
// in the post's address: for /blog/hello-world it is "hello-world".
//
// The site is built ahead of time as plain files, so Next.js has to be told
// which pages exist. `generateStaticParams` gives it the list: one per post.

const POSTS_TO_SUGGEST = 3; // How many other posts "Continue reading" shows.

type PageAddress = { slug: string };

export function generateStaticParams(): PageAddress[] {
  return postsWithPages.map((post) => ({ slug: post.slug }));
}

// The title, description and preview picture that browsers, search engines
// and shared links show for this post.
export async function generateMetadata({ params }: { params: Promise<PageAddress> }): Promise<Metadata> {
  const { slug } = await params;
  const post = postsWithPages.find((candidate) => candidate.slug === slug);
  if (!post) {
    return {};
  }
  const previewPicture = post.cover ? post.cover.src : OG_IMAGE;
  const twitterImage = post.cover ? post.cover.src : OG_IMAGE.url;
  return {
    title: post.title,
    description: post.summary,
    keywords: post.tags,
    authors: [{ name: SITE_NAME }],
    alternates: {
      canonical: post.permalink,
      // /rss.xml is written by velite.config.ts each time the site is built.
      types: { "application/rss+xml": "/rss.xml" },
    },
    openGraph: {
      type: "article",
      siteName: SITE_NAME,
      locale: "en_US",
      title: post.title,
      description: post.summary,
      url: post.permalink,
      publishedTime: post.date,
      modifiedTime: post.updated ?? post.date,
      authors: [SITE_NAME],
      tags: post.tags,
      images: [previewPicture],
    },
    twitter: {
      card: "summary_large_image",
      title: post.title,
      description: post.summary,
      images: [twitterImage],
    },
  };
}

export default async function PostPage({ params }: { params: Promise<PageAddress> }) {
  const { slug } = await params;
  const post = postsWithPages.find((candidate) => candidate.slug === slug);
  if (!post) {
    notFound();
  }

  const otherPosts = listedPosts.filter((other) => other.slug !== post.slug).slice(0, POSTS_TO_SUGGEST);
  // The small line above the title: "Field Notes", plus the post's first tag if it has one.
  const firstTag = post.tags[0];
  const kicker = firstTag ? `Field Notes · ${firstTag}` : "Field Notes";
  const cover = post.cover;
  const jsonLd = serializeJsonLd(buildBlogPostingJsonLd(post));

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: jsonLd }}
      />
      <ReadingProgress />
      <main className={styles.postWrap}>
        <div className={styles.focusVeil} aria-hidden="true" />
        <div className={styles.backRow}>
          <Link href="/blog" className={`pixel-chip ${styles.back}`}>
            <span className={styles.backArrow} aria-hidden="true">←</span>
            Back to blog
          </Link>
        </div>

        <header id="post-masthead" className={styles.masthead}>
          <div className={styles.emblem}>
            <PostPlanet slug={post.slug} />
          </div>
          <div className={`pixel-chip ${styles.kickerChip}`}>
            <span className={styles.kickerStar} aria-hidden="true">✦</span>
            {kicker}
          </div>
          <h1 className={`title-screen ${styles.title}`}>{post.title}</h1>
          <p className={styles.deck}>{post.summary}</p>
          <div className={styles.byline}>
            <span className={styles.bylineItem}>
              By <span className={styles.author}>{SITE_NAME}</span>
            </span>
            <span className={styles.bylineItem}>
              <time dateTime={post.date}>{formatDate(post.date)}</time>
            </span>
            <span className={styles.bylineItem}>{post.readingTime}</span>
          </div>
        </header>

        {cover && (
          <figure className={styles.heroFig}>
            <div className={styles.frame}>
              {/* The picture is decoration: the title above already says what the post is. */}
              <Image
                src={cover.src}
                width={cover.width}
                height={cover.height}
                alt=""
                priority
                decoding="async"
              />
            </div>
          </figure>
        )}

        <div id="post-essay" className={styles.articleShell}>
          <article className={`pixel-panel ${styles.body}`}>
            <div className={styles.prose} data-article-prose="true">
              <Mdx code={post.body} />
            </div>
            <div className={styles.endmark} aria-hidden="true">
              <span className={styles.endmarkLine} />
              <span className={styles.endmarkGlyphs}>✦ ✦ ✦</span>
              <span className={styles.endmarkLine} />
            </div>
          </article>

          <ReadingHud readingTime={post.readingTime} />
        </div>

        {post.tags.length > 0 && (
          <ul className={styles.postTags} aria-label="Post tags">
            {post.tags.map((tag) => (
              <li key={tag}>
                <TagPill tag={tag} />
              </li>
            ))}
          </ul>
        )}

        <div id="post-author" className={styles.landmark}>
          <AuthorCard />
        </div>
        <div id="post-continue" className={styles.landmark}>
          <ContinueReading posts={otherPosts} />
        </div>
      </main>
      <BackToTop />
    </>
  );
}
