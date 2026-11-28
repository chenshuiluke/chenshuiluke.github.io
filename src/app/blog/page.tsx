import Link from "next/link";
import type { Metadata } from "next";
import { listedPosts, listedTags } from "@/content";
import { PostCardGrid } from "@/components/Blog/PostCardGrid";
import styles from "./blog.module.css";

// The blog's front page, at /blog: a heading, a button for each tag, and a
// card for every post, newest first.

export const metadata: Metadata = {
  title: "Blog",
  description: "Field notes on fragrance, code, games, anime and photography.",
};

export default function BlogIndex() {
  const postCount = listedPosts.length === 1 ? "1 post" : `${listedPosts.length} posts`;

  return (
    <main className={styles.page}>
      <header className={styles.indexHeader}>
        <div className={styles.kicker}>Field Notes</div>
        <h1 className={`title-screen ${styles.title}`}>
          Perfume notes and <em>patch notes.</em>
        </h1>
        <p className={styles.deck}>
          Fragrance, code, games, anime, and photography — plus the small
          rituals that tie it all together.
        </p>
        {listedTags.length > 0 && (
          <ul className={styles.tagBar}>
            {listedTags.map((tag) => (
              <li key={tag}>
                <Link href={`/blog/tags/${encodeURIComponent(tag)}`} className="pixel-button">
                  {tag}
                </Link>
              </li>
            ))}
          </ul>
        )}
      </header>

      <div className={styles.indexHead}>
        <h2 className={styles.indexHeadTitle}>All essays</h2>
        <span className={styles.postCount}>{postCount}</span>
      </div>

      <PostCardGrid posts={listedPosts} />
    </main>
  );
}
