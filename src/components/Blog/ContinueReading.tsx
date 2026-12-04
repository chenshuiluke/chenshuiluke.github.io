import Link from "next/link";
import type { Post } from "@/content";
import { PostCardGrid } from "./PostCardGrid";
import styles from "./ContinueReading.module.css";

// Shown under a blog post: cards for a few other posts to read next.
export function ContinueReading({ posts }: { posts: Post[] }) {
  if (posts.length === 0) {
    return null;
  }
  return (
    <section className={styles.section}>
      <div className={styles.headingRow}>
        <h2 className={styles.heading}>Continue reading</h2>
        <Link className={styles.allLink} href="/blog">
          All essays
          <span className={styles.arrow} aria-hidden="true">→</span>
        </Link>
      </div>
      <PostCardGrid posts={posts} />
    </section>
  );
}
