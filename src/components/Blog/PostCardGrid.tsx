import { PostCard } from "./PostCard";
import type { PostPreview } from "./PostCard";
import styles from "./PostCardGrid.module.css";

function gridClassName(count: number): string {
  if (count === 1) {
    return `${styles.grid} ${styles.single}`;
  }
  if (count === 2) {
    return `${styles.grid} ${styles.pair}`;
  }
  return styles.grid;
}

// An adaptive grid of post cards: full-width sleek row for 1 post, 2 across for 2,
// and 3 across for 3+. Used by the blog index, tag pages, and "Continue reading".
export function PostCardGrid({ posts }: { posts: PostPreview[] }) {
  const cardVariant = posts.length === 1 ? "wide" : "default";

  return (
    <ul className={gridClassName(posts.length)}>
      {posts.map((post) => (
        <li key={post.slug}>
          <PostCard post={post} variant={cardVariant} />
        </li>
      ))}
    </ul>
  );
}
