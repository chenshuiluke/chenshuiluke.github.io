import styles from "./Footer.module.css";
import { EMAIL, GITHUB_URL } from "@/lib/site";

export function Footer() {
  return (
    <footer className={styles.footer}>
      <nav className={styles.links} aria-label="Elsewhere">
        <a href={`mailto:${EMAIL}`}><span data-hole-text>Contact</span></a>
        <a href={GITHUB_URL}><span data-hole-text>GitHub</span></a>
        <a href="/rss.xml"><span data-hole-text>RSS</span></a>
      </nav>
    </footer>
  );
}
