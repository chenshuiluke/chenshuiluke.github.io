import Link from "next/link";
import styles from "./TagPill.module.css";

// A compact pixel chip that leads to every post with that tag.
export function TagPill({ tag, active = false }: { tag: string; active?: boolean }) {
  const chipClass = active ? "pixel-chip pixel-chip-active" : "pixel-chip";

  return (
    <Link
      href={`/blog/tags/${encodeURIComponent(tag)}`}
      className={chipClass}
      aria-current={active ? "page" : undefined}
    >
      <span className={styles.hash} aria-hidden="true">#</span>
      {tag}
    </Link>
  );
}
