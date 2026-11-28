import Link from "next/link";
import type { Post } from "@/content";
import { formatDate } from "@/lib/format-date";
import { PostPlanet } from "./PostPlanet";
import styles from "./PostCard.module.css";

// One post shown as a card: its first tag and reading time, its planet, its
// title, its summary and its date. The whole card is a link to the post.
export function PostCard({ post }: { post: Post }) {
  const primaryTag = post.tags[0];
  return (
    <Link href={post.permalink} className={`pixel-panel ${styles.card}`}>
      <div className={styles.top}>
        <div className={styles.tag}>
          {primaryTag ? `${primaryTag} · ${post.readingTime}` : post.readingTime}
        </div>
        <div className={styles.planet}><PostPlanet slug={post.slug} /></div>
      </div>
      <h3 className={styles.title}>{post.title}</h3>
      <p className={styles.summary}>{post.summary}</p>
      <div className={styles.meta}>{formatDate(post.date)}</div>
    </Link>
  );
}
