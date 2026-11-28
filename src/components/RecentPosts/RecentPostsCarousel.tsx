"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { GravityText } from "@/components/GravityText/GravityText";
import styles from "./RecentPostsCarousel.module.css";

// The "From the blog" box on the home page: it shows one post at a time and
// moves to the next every few seconds. RecentPosts.tsx chooses the posts.
//
// It stops moving by itself while the visitor is pointing at it, has clicked
// into it, has pressed Pause, has asked their device for less motion, or is
// looking at another tab. Nobody should have a headline pulled away mid-read.

const SECONDS_PER_POST = 8;

type PostPreview = { title: string; summary: string; permalink: string };

export function RecentPostsCarousel({ posts }: { posts: PostPreview[] }) {
  // Which post is showing: 0 is the first.
  const [shownIndex, setShownIndex] = useState(0);
  const [pausedByButton, setPausedByButton] = useState(false);
  const [mouseIsOver, setMouseIsOver] = useState(false);
  const [keyboardIsInside, setKeyboardIsInside] = useState(false);

  // Moves forward or back by `steps` posts, wrapping round at either end.
  function showAnother(steps: number) {
    setShownIndex((current) => (current + steps + posts.length) % posts.length);
  }

  // Runs the timer that moves to the next post. React runs this again
  // whenever one of the values in the list at the bottom changes.
  useEffect(() => {
    const visitorIsReading = pausedByButton || mouseIsOver || keyboardIsInside;
    if (posts.length < 2 || visitorIsReading) {
      return;
    }
    const wantsLessMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let timer: ReturnType<typeof setInterval> | undefined;

    // Starts the timer, unless the visitor wants less motion or is on another tab.
    function startOrStopTimer() {
      clearInterval(timer);
      if (wantsLessMotion.matches || document.hidden) {
        return;
      }
      timer = setInterval(() => {
        setShownIndex((current) => (current + 1) % posts.length);
      }, SECONDS_PER_POST * 1000);
    }

    startOrStopTimer();
    wantsLessMotion.addEventListener("change", startOrStopTimer);
    document.addEventListener("visibilitychange", startOrStopTimer);
    // React calls this to tidy up before running the effect again, and when the box goes away.
    return () => {
      clearInterval(timer);
      wantsLessMotion.removeEventListener("change", startOrStopTimer);
      document.removeEventListener("visibilitychange", startOrStopTimer);
    };
  }, [posts.length, pausedByButton, mouseIsOver, keyboardIsInside]);

  if (posts.length === 0) {
    return null;
  }
  const post = posts[shownIndex % posts.length];
  const position = (shownIndex % posts.length) + 1;
  // "01 / 03"
  const counter = `${String(position).padStart(2, "0")} / ${String(posts.length).padStart(2, "0")}`;
  // Screen readers announce the new post only when the visitor changed it
  // themselves. Otherwise they would be interrupted every few seconds.
  const announceChanges = pausedByButton || keyboardIsInside ? "polite" : "off";

  return (
    <section
      className={`pixel-panel ${styles.section}`}
      aria-labelledby="recent-posts-heading"
      aria-roledescription="carousel"
      onMouseEnter={() => setMouseIsOver(true)}
      onMouseLeave={() => setMouseIsOver(false)}
      onFocusCapture={() => setKeyboardIsInside(true)}
      onBlurCapture={(event) => {
        // Focus moving from one button inside the box to another does not count as leaving.
        const movedOutside = !event.currentTarget.contains(event.relatedTarget);
        if (movedOutside) {
          setKeyboardIsInside(false);
        }
      }}
    >
      <header className={styles.header}>
        <h2 id="recent-posts-heading"><GravityText>From the blog</GravityText></h2>
        <Link href="/blog"><span data-hole-text>All posts ↗</span></Link>
      </header>

      <div aria-live={announceChanges} aria-atomic="true">
        {/* `key` makes React treat each post as a new element, so the fade-in plays again. */}
        <article
          key={post.permalink}
          className={styles.card}
          aria-roledescription="slide"
          aria-label={`${position} of ${posts.length}`}
        >
          <h3 className={styles.title}>
            <Link href={post.permalink}><GravityText>{post.title}</GravityText></Link>
          </h3>
          <p className={styles.summary}><GravityText>{post.summary}</GravityText></p>
          <Link className={styles.read} href={post.permalink}>
            <span data-hole-text>Read the story <span aria-hidden="true">→</span></span>
          </Link>
        </article>
      </div>

      {posts.length > 1 && (
        <div className={styles.controls}>
          <button type="button" onClick={() => setPausedByButton(!pausedByButton)} aria-pressed={pausedByButton}>
            <span data-hole-text>{pausedByButton ? "Play previews" : "Pause previews"}</span>
          </button>
          <span className={styles.counter} aria-hidden="true">{counter}</span>
          <button type="button" aria-label="Previous blog preview" onClick={() => showAnother(-1)}>←</button>
          <button type="button" aria-label="Next blog preview" onClick={() => showAnother(1)}>→</button>
        </div>
      )}
    </section>
  );
}
