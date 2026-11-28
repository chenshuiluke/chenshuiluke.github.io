import Link from "next/link";
import { SITE_NAME } from "@/lib/site";
import styles from "./Nav.module.css";

// The strip at the top of every page: the site's name on the left (a link
// home) and a link to the blog on the right.
//
// The name is drawn three times, stacked: a cyan copy and a magenta copy
// peek out from behind the top one, like a misprinted comic. Nav.module.css
// does the stacking.
//
// SpaceSimulation leans every [data-hole-text] element toward the black hole.
export function Nav() {
  return (
    <nav className={styles.nav}>
      <Link href="/" className={styles.logo} aria-label={`${SITE_NAME} — home`}>
        <span className={styles.stack} aria-hidden="true" data-hole-text>
          <span className={`${styles.layer} ${styles.layerCyan}`}>{SITE_NAME}</span>
          <span className={`${styles.layer} ${styles.layerMagenta}`}>{SITE_NAME}</span>
          <span className={`${styles.layer} ${styles.layerTop}`}>{SITE_NAME}</span>
        </span>
      </Link>
      <div className={styles.links}>
        <Link href="/blog"><span data-hole-text>Blog</span></Link>
      </div>
    </nav>
  );
}
