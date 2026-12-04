import Link from "next/link";
import { Avatar } from "@/components/Avatar/Avatar";
import { GravityText } from "@/components/GravityText/GravityText";
import { EMAIL } from "@/lib/site";
import styles from "./Intro.module.css";

// The introduction at the top of the home page: the avatar, role badge,
// greeting, brief field note, and primary/secondary actions.
//
// GravityText wraps words so that SpaceSimulation can lean each one toward
// the black hole. Button labels are marked the same way by hand.
export function Intro() {
  return (
    <section className={styles.intro} aria-label="Introduction">
      <Avatar />
      <p className={`pixel-chip ${styles.eyebrow}`}>
        <span className={styles.eyebrowDot} aria-hidden="true" />
        <GravityText>Full Stack Software Engineer</GravityText>
        <span className={styles.eyebrowSpark} aria-hidden="true">✦</span>
      </p>
      <h1 className={`title-screen ${styles.headline}`}>
        <GravityText>{"Hello, I'm Luke."}</GravityText>
      </h1>
      <p className={styles.deck}>
        <GravityText>
          Building for the web from Jamaica — field notes on code, games, cameras &amp; craft.
        </GravityText>
      </p>
      <div className={styles.buttonRow}>
        <a href={`mailto:${EMAIL}`} className="pixel-button-primary">
          <span data-hole-text>
            Contact me <span className={styles.ctaSpark} aria-hidden="true">✦</span>
          </span>
        </a>
        <Link href="/blog" className={`pixel-button ${styles.secondaryCta}`}>
          <span data-hole-text>
            Read the blog <span className={styles.ctaArrow} aria-hidden="true">→</span>
          </span>
        </Link>
      </div>
      <div className={styles.starDivider} aria-hidden="true">
        <span className={styles.starLine} />
        <span className={styles.starGem}>◆</span>
        <span className={styles.starLine} />
      </div>
    </section>
  );
}
