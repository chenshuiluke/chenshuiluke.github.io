import Image from "next/image";
import { AUTHOR_BIO, GITHUB_URL, SITE_NAME } from "@/lib/site";
import styles from "./AuthorCard.module.css";

// The card under every blog post: the author's picture, name, a line about
// him, and a button to his GitHub page.
export function AuthorCard() {
  return (
    <aside className={`pixel-panel ${styles.card}`} aria-label="About the author">
      <div className={styles.avatar}>
        <Image
          src="/luke-avatar.webp"
          alt={`Portrait of ${SITE_NAME}`}
          width={68}
          height={68}
          loading="lazy"
          decoding="async"
        />
      </div>
      <div className={styles.info}>
        <div className={styles.kicker}>Written by</div>
        <div className={styles.name}>{SITE_NAME}</div>
        <p className={styles.bio}>{AUTHOR_BIO}</p>
      </div>
      <a
        className={`pixel-button ${styles.follow}`}
        href={GITHUB_URL}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={`Follow ${SITE_NAME} on GitHub`}
      >
        Follow
        <span aria-hidden="true">↗</span>
      </a>
    </aside>
  );
}
