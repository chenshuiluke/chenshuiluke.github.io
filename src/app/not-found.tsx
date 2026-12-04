import Link from "next/link";
import type { Metadata } from "next";
import { GravityText } from "@/components/GravityText/GravityText";
import { DriftTelemetry } from "@/components/SiteChrome/DriftTelemetry";
import { SiteChrome } from "@/components/SiteChrome/SiteChrome";
import styles from "./not-found.module.css";

// The page shown for any address that does not exist (a "404").
//
// GravityText wraps words so that SpaceSimulation can lean each one toward
// the black hole. The buttons' labels are marked the same way by hand.

export const metadata: Metadata = { title: "Lost in space" };

export default function NotFound() {
  return (
    <SiteChrome showFooterLinks={true}>
      <main className={styles.page}>
        <div className={styles.portal} aria-hidden="true">
          <div className={styles.portalOuter} />
          <div className={styles.portalInner} />
          <div className={styles.portalCrosshairX} />
          <div className={styles.portalCrosshairY} />
        </div>

        <p className={`pixel-chip ${styles.signalBadge}`}>
          <span className={styles.signalDot} aria-hidden="true" />
          <span data-hole-text>Signal lost · Event Horizon 404</span>
        </p>

        <p className={styles.code} aria-hidden="true">
          <GravityText>404</GravityText>
        </p>

        <h1 className={`title-screen ${styles.title}`}>
          <GravityText>Lost in space.</GravityText>
        </h1>

        <div className={`pixel-panel ${styles.card}`}>
          <div className={styles.cardHeader}>
            <span className={styles.cardTag}>TELEMETRY LOG</span>
            <span className={styles.cardStatus}>SECTOR // UNKNOWN</span>
          </div>
          <p className={styles.text}>
            <GravityText>
              This route drifted past the event horizon. Steer back to charted
              coordinates or explore the field notes.
            </GravityText>
          </p>
          <DriftTelemetry />
        </div>

        <div className={styles.buttons}>
          <Link href="/" className="pixel-button-primary">
            <span data-hole-text>Back home ✦</span>
          </Link>
          <Link href="/blog" className={`pixel-button ${styles.blogButton}`}>
            <span data-hole-text>Read the blog</span>
          </Link>
        </div>
      </main>
    </SiteChrome>
  );
}
