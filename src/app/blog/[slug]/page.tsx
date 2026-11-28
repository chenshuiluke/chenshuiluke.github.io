import { posts } from "@/content";
import { notFound } from "next/navigation";
import Link from "next/link";
import Image from "next/image";
import type { Metadata } from "next";
import { Mdx } from "@/components/Blog/Mdx";
import { TagPill } from "@/components/Blog/TagPill";
import { ReadingProgress } from "@/components/Blog/ReadingProgress";
import { AuthorCard } from "@/components/Blog/AuthorCard";
import { ContinueReading } from "@/components/Blog/ContinueReading";
import { PostPlanet } from "@/components/Blog/PostPlanet";
import { formatDate } from "@/lib/format-date";
import { GITHUB_URL, OG_IMAGE, SITE_NAME } from "@/lib/site";
import styles from "../blog.module.css";

const AUTHOR = {
  name: SITE_NAME,
  bio: "Full Stack Software Engineer in Jamaica. Writes about games, fragrances, tools, photography, anime and other random stuff.",
  followHref: GITHUB_URL,
};

interface Params {
  slug: string;
}

export function generateStaticParams(): Params[] {
  return posts.map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<Params>;
}): Promise<Metadata> {
  const { slug } = await params;
  const post = posts.find((p) => p.slug === slug);
  if (!post) return {};
  return {
    title: post.title,
    description: post.summary,
    alternates: {
      canonical: post.permalink,
      types: { "application/rss+xml": "/rss.xml" },
    },
    openGraph: {
      type: "article",
      siteName: SITE_NAME,
      title: post.title,
      description: post.summary,
      url: post.permalink,
      publishedTime: post.date,
      modifiedTime: post.updated,
      authors: [SITE_NAME],
      tags: post.tags,
      images: [post.cover ? post.cover.src : OG_IMAGE],
    },
  };
}

export default async function PostPage({
  params,
}: {
  params: Promise<Params>;
}) {
  const { slug } = await params;
  const post = posts.find((p) => p.slug === slug);
  if (!post) notFound();

  const others = posts
    .filter((p) => p.slug !== post.slug && !p.draft)
    .sort((a, b) => +new Date(b.date) - +new Date(a.date))
    .slice(0, 3);

  const kicker = post.tags[0]
    ? `Field Notes · ${post.tags[0]}`
    : "Field Notes";
  const cover = post.cover;

  return (
    <>
      <ReadingProgress />
      <main className={styles.postWrap}>
        <Link href="/blog" className={`pixel-button ${styles.back}`}>
          <span className={styles.arrow} aria-hidden="true">←</span>
          Back to blog
        </Link>

        <header className={styles.masthead}>
          <div className={styles.emblem}><PostPlanet slug={post.slug} /></div>
          <div className={styles.kicker}>{kicker}</div>
          <h1 className={`title-screen ${styles.title}`}>{post.title}</h1>
          {post.summary && <p className={styles.deck}>{post.summary}</p>}
          <div className={styles.byline}>
            <span>
              By <span className={styles.author}>{AUTHOR.name}</span>
            </span>
            <span className={styles.dot} />
            <time dateTime={post.date}>{formatDate(post.date)}</time>
            <span className={styles.dot} />
            <span>{post.readingTime}</span>
          </div>
        </header>

        {cover && (
          <figure className={styles.heroFig}>
            <div className={styles.frame}>
              <Image src={cover.src} width={cover.width} height={cover.height} alt="" />
            </div>
          </figure>
        )}

        <article className={`pixel-panel ${styles.body}`}>
          <div className={styles.prose}>
            <Mdx code={post.body} />
          </div>
          <div className={styles.endmark}>✦✦✦</div>
        </article>

        {post.tags.length > 0 && (
          <ul className={styles.postTags}>
            {post.tags.map((t) => (
              <li key={t}>
                <TagPill tag={t} />
              </li>
            ))}
          </ul>
        )}

        <AuthorCard
          name={AUTHOR.name}
          bio={AUTHOR.bio}
          followHref={AUTHOR.followHref}
        />

        <ContinueReading posts={others} />
      </main>
    </>
  );
}
