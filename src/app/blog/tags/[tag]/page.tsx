import { notFound } from "next/navigation";
import Link from "next/link";
import type { Metadata } from "next";
import { listedPosts, listedTags } from "@/content";
import { PostCardGrid } from "@/components/Blog/PostCardGrid";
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
  return { title: `#${tag} — Blog` };
}

export default async function TagPage({ params }: { params: Promise<PageAddress> }) {
  const { tag } = await params;
  const postsWithTag = listedPosts.filter((post) => post.tags.includes(tag));
  if (postsWithTag.length === 0) {
    notFound();
  }
  const postCount = postsWithTag.length === 1 ? "1 post" : `${postsWithTag.length} posts`;

  return (
    <main className={styles.page}>
      <Link href="/blog" className={`pixel-button ${styles.back}`}>
        <span aria-hidden="true">←</span>
        Back to blog
      </Link>
      <header className={styles.header}>
        <h1 className={`title-screen ${styles.title}`}>#{tag}</h1>
        <p className={styles.postCount}>{postCount}</p>
      </header>
      <PostCardGrid posts={postsWithTag} />
    </main>
  );
}
