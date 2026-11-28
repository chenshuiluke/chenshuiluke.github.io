import Link from "next/link";
import type { Metadata } from "next";
import { GravityText } from "@/components/GravityText/GravityText";
import { SiteChrome } from "@/components/SiteChrome/SiteChrome";
import styles from "./not-found.module.css";

export const metadata: Metadata = { title: "Lost in space" };

export default function NotFound() {
  return (
    <SiteChrome>
      <main className={styles.page}>
        <p className={styles.code} aria-hidden="true"><GravityText>404</GravityText></p>
        <h1 className={`title-screen ${styles.title}`}><GravityText>Lost in space.</GravityText></h1>
        <p className={styles.text}>
          <GravityText>This page drifted past the event horizon.</GravityText>
        </p>
        <div className={styles.actions}>
          <Link href="/" className={styles.primary}><span data-hole-text>Back home ✦</span></Link>
          <Link href="/blog" className={styles.secondary}><span data-hole-text>Read the blog</span></Link>
        </div>
      </main>
    </SiteChrome>
  );
}
