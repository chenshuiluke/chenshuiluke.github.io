import type { Post } from "@/content";
import { PostCard } from "./PostCard";
import styles from "./PostCardGrid.module.css";

// A grid of post cards: three across on a wide screen, one across on a narrow one.
// Used by the blog's front page, the tag pages, and "Continue reading" under a post.
export function PostCardGrid({ posts }: { posts: Post[] }) {
  return (
    <ul className={styles.grid}>
      {posts.map((post) => (
        <li key={post.slug}>
          <PostCard post={post} />
        </li>
      ))}
    </ul>
  );
}
