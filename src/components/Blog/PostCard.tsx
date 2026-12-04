import Image from "next/image";
import type { Post } from "@/content";
import { formatDate } from "@/lib/format-date";
import { PostPlanet } from "./PostPlanet";
import { SpotlightLink } from "./SpotlightLink";
import styles from "./PostCard.module.css";

export type PostPreview = Pick<
  Post,
  "slug" | "permalink" | "title" | "summary" | "date" | "readingTime" | "tags" | "cover"
>;

export type PostCardVariant = "default" | "featured" | "wide";

const FEATURED_TAG_LIMIT = 3;

function cardClassName(variant: PostCardVariant): string {
  if (variant === "featured") {
    return `pixel-panel ${styles.card} ${styles.featured}`;
  }
  if (variant === "wide") {
    return `pixel-panel ${styles.card} ${styles.wide}`;
  }
  return `pixel-panel ${styles.card}`;
}

function OrbitalReticle() {
  return (
    <svg
      className={styles.orbitalSvg}
      viewBox="0 0 220 220"
      fill="none"
      aria-hidden="true"
    >
      <circle
        cx="110"
        cy="110"
        r="86"
        className={styles.orbitRingOuter}
      />
      <circle
        cx="110"
        cy="110"
        r="62"
        className={styles.orbitRingInner}
      />
      <g className={styles.orbitSatelliteGroup}>
        <rect x="193" y="107" width="6" height="6" className={styles.orbitSatellite} />
      </g>
      <g className={styles.orbitProbeGroup}>
        <rect x="46" y="108" width="4" height="4" className={styles.orbitProbe} />
      </g>
    </svg>
  );
}

function FeaturedVisual({ post }: { post: PostPreview }) {
  if (post.cover) {
    return (
      <div className={styles.coverBay} aria-hidden="true">
        <Image
          src={post.cover.src}
          width={post.cover.width}
          height={post.cover.height}
          alt=""
          loading="eager"
          decoding="async"
          className={styles.coverImg}
        />
        <div className={styles.coverPlanet}>
          <PostPlanet slug={post.slug} />
        </div>
      </div>
    );
  }

  return (
    <div className={styles.orbitalBay} aria-hidden="true">
      <OrbitalReticle />
      <div className={styles.orbitalPlanet}>
        <PostPlanet slug={post.slug} />
      </div>
      <span className={styles.orbitalTelemetry}>ORBITAL LOCK</span>
    </div>
  );
}

// One post shown as an observatory card. Supports standard grid, wide single-row,
// and featured showcase layouts. The whole card is a spotlight link to the post.
export function PostCard({
  post,
  variant = "default",
}: {
  post: PostPreview;
  variant?: PostCardVariant;
}) {
  const primaryTag = post.tags[0];
  const isFeatured = variant === "featured";
  const previewTags = isFeatured ? post.tags.slice(0, FEATURED_TAG_LIMIT) : [];

  return (
    <SpotlightLink href={post.permalink} className={cardClassName(variant)}>
      <div className={styles.spotlight} aria-hidden="true" />
      <div className={styles.content}>
        <div className={styles.top}>
          <div className={styles.kickerRow}>
            {isFeatured && (
              <span className={styles.featuredBadge}>
                <span aria-hidden="true">✦</span>
                Latest
              </span>
            )}
            <div className={styles.tag}>
              {primaryTag ? `${primaryTag} · ${post.readingTime}` : post.readingTime}
            </div>
          </div>
          {!isFeatured && (
            <div className={styles.planet} aria-hidden="true">
              <PostPlanet slug={post.slug} />
            </div>
          )}
        </div>

        <h3 className={styles.title}>{post.title}</h3>
        <p className={styles.summary}>{post.summary}</p>

        {previewTags.length > 0 && (
          <div className={styles.previewTags} aria-hidden="true">
            {previewTags.map((tag) => (
              <span key={tag} className={styles.previewTag}>
                #{tag}
              </span>
            ))}
          </div>
        )}

        <div className={styles.footer}>
          <time className={styles.meta} dateTime={post.date}>
            {formatDate(post.date)}
          </time>
          <span className={styles.readCue}>
            {isFeatured ? "Read essay" : "Read"}
            <span className={styles.arrow} aria-hidden="true">→</span>
          </span>
        </div>
      </div>

      {isFeatured && <FeaturedVisual post={post} />}
    </SpotlightLink>
  );
}
