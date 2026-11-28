import Image from "next/image";
import { AUTHOR_BIO, GITHUB_URL, SITE_NAME } from "@/lib/site";
import styles from "./AuthorCard.module.css";

// The card under every blog post: the author's picture, name, a line about
// him, and a button to his GitHub page.
export function AuthorCard() {
  return (
    <aside className={`pixel-panel ${styles.card}`}>
      <div className={styles.avatar}>
        <Image src="/luke-avatar.webp" alt={SITE_NAME} width={64} height={64} />
      </div>
      <div>
        <div className={styles.name}>{SITE_NAME}</div>
        <div className={styles.bio}>{AUTHOR_BIO}</div>
      </div>
      <a className={`pixel-button ${styles.follow}`} href={GITHUB_URL}>
        Follow
      </a>
    </aside>
  );
}
