import Link from "next/link";
import type { Metadata } from "next";
import { GravityText } from "@/components/GravityText/GravityText";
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
        <p className={styles.code} aria-hidden="true"><GravityText>404</GravityText></p>
        <h1 className={`title-screen ${styles.title}`}><GravityText>Lost in space.</GravityText></h1>
        <p className={styles.text}>
          <GravityText>This page drifted past the event horizon.</GravityText>
        </p>
        <div className={styles.buttons}>
          <Link href="/" className="pixel-button-primary"><span data-hole-text>Back home ✦</span></Link>
          <Link href="/blog" className={`pixel-button ${styles.blogButton}`}><span data-hole-text>Read the blog</span></Link>
        </div>
      </main>
    </SiteChrome>
  );
}
