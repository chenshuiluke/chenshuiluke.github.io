import Link from "next/link";
import { GravityText } from "@/components/GravityText/GravityText";
import styles from "./RecentPostsCarousel.module.css";

export type PostPreview = {
  title: string;
  summary: string;
  permalink: string;
  date: string;
  formattedDate: string;
  readingTime: string;
  tags: string[];
};

export function PlanetGlyph({ isLive }: { isLive: boolean }) {
  return (
    <svg
      className={`${styles.planetGlyph} ${isLive ? styles.planetGlyphLive : ""}`}
      viewBox="0 0 14 14"
      width="16"
      height="16"
      shapeRendering="crispEdges"
      aria-hidden="true"
    >
      <rect x="4" y="3" width="6" height="8" fill="var(--warm)" />
      <rect x="3" y="4" width="8" height="6" fill="var(--warm)" />
      <rect x="4" y="4" width="4" height="3" fill="var(--gold-bright)" />
      <rect x="5" y="9" width="5" height="2" fill="var(--warm-deep)" />
      <rect x="1" y="7" width="3" height="1" fill="var(--cyan)" />
      <rect x="3" y="8" width="4" height="1" fill="var(--cyan-soft)" />
      <rect x="7" y="7" width="4" height="1" fill="var(--cyan-soft)" />
      <rect x="10" y="6" width="3" height="1" fill="var(--cyan)" />
    </svg>
  );
}

export function CarouselHeader({ visitorIsReading }: { visitorIsReading: boolean }) {
  return (
    <header className={styles.header}>
      <div className={styles.headerTitle}>
        <PlanetGlyph isLive={!visitorIsReading} />
        <span
          className={`${styles.statusDot} ${visitorIsReading ? styles.statusPaused : styles.statusLive}`}
          aria-hidden="true"
        />
        <h2 id="recent-posts-heading"><GravityText>From the blog</GravityText></h2>
      </div>
      <Link href="/blog" className={styles.allLink}>
        <span data-hole-text>
          All posts <span className={styles.linkArrow} aria-hidden="true">↗</span>
        </span>
      </Link>
    </header>
  );
}

export function CarouselHintBar() {
  return (
    <p className={styles.hintBar}>
      <span className={styles.hintLabel}>TIP</span>
      <span className={styles.hintDesktop}>
        CLICK SKY OR PRESS <kbd className={styles.kbd}>SPACE</kbd> FOR SHOCKWAVES · HOLD FOR NOVA ·{" "}
        <kbd className={styles.kbd}>⌘K</kbd> COMMAND DECK
      </span>
      <span className={styles.hintMobile}>
        TAP LUKE · TAP SKY · HOLD FOR NOVA
      </span>
    </p>
  );
}

export function SlideCard({
  post,
  position,
  total,
}: {
  post: PostPreview;
  position: number;
  total: number;
}) {
  return (
    <article
      className={styles.card}
      aria-roledescription="slide"
      aria-label={`${position} of ${total}`}
    >
      <div className={styles.metaRow}>
        <div className={styles.metaText}>
          <time dateTime={post.date}>{post.formattedDate}</time>
          <span className={styles.metaDivider} aria-hidden="true">✦</span>
          <span>{post.readingTime}</span>
        </div>
        {post.tags.length > 0 && (
          <div className={styles.tagList}>
            {post.tags.map((tag) => (
              <Link key={tag} href={`/blog/tags/${tag}`} className={`pixel-chip ${styles.tagChip}`}>
                {tag}
              </Link>
            ))}
          </div>
        )}
      </div>

      <h3 className={styles.title}>
        <Link href={post.permalink}><GravityText>{post.title}</GravityText></Link>
      </h3>
      <p className={styles.summary}><GravityText>{post.summary}</GravityText></p>
      <Link
        className={styles.read}
        href={post.permalink}
        aria-label={`Read the story: ${post.title}`}
      >
        <span data-hole-text>
          Read the story <span className={styles.readArrow} aria-hidden="true">→</span>
        </span>
      </Link>
    </article>
  );
}

type ControlsProps = {
  posts: PostPreview[];
  activeIndex: number;
  counter: string;
  pausedByButton: boolean;
  onTogglePause: () => void;
  onSelectSlide: (targetIndex: number) => void;
  onStep: (steps: number) => void;
};

export function CarouselControls({
  posts,
  activeIndex,
  counter,
  pausedByButton,
  onTogglePause,
  onSelectSlide,
  onStep,
}: ControlsProps) {
  return (
    <div className={styles.controls}>
      <button
        type="button"
        className={styles.pauseButton}
        onClick={onTogglePause}
        aria-pressed={pausedByButton}
        aria-label={pausedByButton ? "Play post previews" : "Pause post previews"}
      >
        <span className={styles.pauseIcon} aria-hidden="true">{pausedByButton ? "▶" : "❚❚"}</span>
        <span>{pausedByButton ? "Play" : "Pause"}</span>
      </button>

      <div className={styles.pips} role="group" aria-label="Choose blog preview">
        {posts.map((item, index) => {
          const isActive = index === activeIndex;
          return (
            <button
              key={item.permalink}
              type="button"
              className={`${styles.pipButton} ${isActive ? styles.pipActive : ""}`}
              onClick={() => onSelectSlide(index)}
              aria-label={`Show post ${index + 1} of ${posts.length}`}
              aria-current={isActive ? "true" : undefined}
            >
              <span className={styles.pipBar} aria-hidden="true" />
            </button>
          );
        })}
      </div>

      <span className={styles.counter} aria-hidden="true">{counter}</span>
      <div className={styles.navButtons}>
        <button
          type="button"
          className={styles.stepButton}
          aria-label="Previous blog preview"
          onClick={() => onStep(-1)}
        >
          ←
        </button>
        <button
          type="button"
          className={styles.stepButton}
          aria-label="Next blog preview"
          onClick={() => onStep(1)}
        >
          →
        </button>
      </div>
    </div>
  );
}
