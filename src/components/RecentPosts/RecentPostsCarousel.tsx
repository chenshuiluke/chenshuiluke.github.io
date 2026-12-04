"use client";

import { useEffect, useState } from "react";
import type { Dispatch, KeyboardEvent, PointerEvent, SetStateAction } from "react";
import { CarouselControls, CarouselHeader, CarouselHintBar, SlideCard, type PostPreview } from "./CarouselParts";
import styles from "./RecentPostsCarousel.module.css";

// The "From the blog" showcase on the home page: shows one post at a time and
// advances every few seconds. RecentPosts.tsx selects the posts at build time.
//
// Auto-advance pauses while the visitor is hovering, has keyboard focus inside,
// pressed Pause, enabled reduced motion, or switched to another browser tab.
// Supports keyboard Left/Right navigation, 60fps cursor spotlight, and micro-tilt.

const SECONDS_PER_POST = 8;
const MAX_TILT_DEG = 1.5;

function playUiClick() {
  window.dispatchEvent(new CustomEvent("observatory:sfx", { detail: { type: "click" } }));
}

function updateSpotlightAndTilt(event: PointerEvent<HTMLElement>) {
  const bounds = event.currentTarget.getBoundingClientRect();
  const x = Math.round(event.clientX - bounds.left);
  const y = Math.round(event.clientY - bounds.top);
  const ratioX = bounds.width > 0 ? (event.clientX - bounds.left) / bounds.width : 0.5;
  const ratioY = bounds.height > 0 ? (event.clientY - bounds.top) / bounds.height : 0.5;
  const rotateY = ((ratioX - 0.5) * 2 * MAX_TILT_DEG).toFixed(2);
  const rotateX = ((0.5 - ratioY) * 2 * MAX_TILT_DEG).toFixed(2);
  event.currentTarget.style.setProperty("--mx", `${x}px`);
  event.currentTarget.style.setProperty("--my", `${y}px`);
  event.currentTarget.style.setProperty("--rx", `${rotateX}deg`);
  event.currentTarget.style.setProperty("--ry", `${rotateY}deg`);
}

function resetTilt(event: PointerEvent<HTMLElement>) {
  event.currentTarget.style.setProperty("--rx", "0deg");
  event.currentTarget.style.setProperty("--ry", "0deg");
}

function useAutoAdvance(
  count: number,
  paused: boolean,
  setShownIndex: Dispatch<SetStateAction<number>>,
) {
  useEffect(() => {
    if (count < 2 || paused) {
      return;
    }
    const wantsLessMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let timer: ReturnType<typeof setInterval> | undefined;

    function startOrStopTimer() {
      clearInterval(timer);
      if (wantsLessMotion.matches || document.hidden) {
        return;
      }
      timer = setInterval(() => {
        setShownIndex((current) => (current + 1) % count);
      }, SECONDS_PER_POST * 1000);
    }

    startOrStopTimer();
    wantsLessMotion.addEventListener("change", startOrStopTimer);
    document.addEventListener("visibilitychange", startOrStopTimer);
    return () => {
      clearInterval(timer);
      wantsLessMotion.removeEventListener("change", startOrStopTimer);
      document.removeEventListener("visibilitychange", startOrStopTimer);
    };
  }, [count, paused, setShownIndex]);
}

export function RecentPostsCarousel({ posts }: { posts: PostPreview[] }) {
  const [shownIndex, setShownIndex] = useState(0);
  const [pausedByButton, setPausedByButton] = useState(false);
  const [mouseIsOver, setMouseIsOver] = useState(false);
  const [keyboardIsInside, setKeyboardIsInside] = useState(false);

  const visitorIsReading = pausedByButton || mouseIsOver || keyboardIsInside;

  function showAnother(steps: number) {
    playUiClick();
    setShownIndex((current) => (current + steps + posts.length) % posts.length);
  }

  function selectSlide(targetIndex: number) {
    playUiClick();
    setShownIndex(targetIndex);
  }

  function togglePause() {
    playUiClick();
    setPausedByButton((current) => !current);
  }

  function handleKeyDown(event: KeyboardEvent<HTMLElement>) {
    if (posts.length < 2) {
      return;
    }
    if (event.key === "ArrowLeft") {
      event.preventDefault();
      showAnother(-1);
    } else if (event.key === "ArrowRight") {
      event.preventDefault();
      showAnother(1);
    }
  }

  useAutoAdvance(posts.length, visitorIsReading, setShownIndex);

  if (posts.length === 0) {
    return null;
  }

  const activeIndex = shownIndex % posts.length;
  const post = posts[activeIndex];
  const position = activeIndex + 1;
  const counter = `${String(position).padStart(2, "0")} / ${String(posts.length).padStart(2, "0")}`;
  const announceChanges = pausedByButton || keyboardIsInside ? "polite" : "off";

  return (
    <div className={styles.carouselWrap}>
      <section
        className={`pixel-panel ${styles.section}`}
        aria-labelledby="recent-posts-heading"
        aria-roledescription="carousel"
        onPointerMove={updateSpotlightAndTilt}
        onPointerLeave={resetTilt}
        onKeyDown={handleKeyDown}
        onMouseEnter={() => setMouseIsOver(true)}
        onMouseLeave={() => setMouseIsOver(false)}
        onFocusCapture={() => setKeyboardIsInside(true)}
        onBlurCapture={(event) => {
          const movedOutside = !event.currentTarget.contains(event.relatedTarget);
          if (movedOutside) {
            setKeyboardIsInside(false);
          }
        }}
      >
        <div className={styles.spotlight} aria-hidden="true" />
        <CarouselHeader visitorIsReading={visitorIsReading} />

        {posts.length > 1 && (
          <div className={styles.progressTrack} aria-hidden="true">
            <div
              key={activeIndex}
              className={`${styles.progressBar} ${visitorIsReading ? styles.progressPaused : ""}`}
              style={{ animationDuration: `${SECONDS_PER_POST}s` }}
            />
          </div>
        )}

        <div aria-live={announceChanges} aria-atomic="true">
          <SlideCard key={post.permalink} post={post} position={position} total={posts.length} />
        </div>

        {posts.length > 1 && (
          <CarouselControls
            posts={posts}
            activeIndex={activeIndex}
            counter={counter}
            pausedByButton={pausedByButton}
            onTogglePause={togglePause}
            onSelectSlide={selectSlide}
            onStep={showAnother}
          />
        )}
      </section>
      <CarouselHintBar />
    </div>
  );
}
