"use client";

import { useEffect, useState } from "react";
import { emitBlogSfx } from "./blog-sfx";
import styles from "./BackToTop.module.css";

const SHOW_AFTER_PX = 260;

// Sleek floating pixel thruster button that appears after scrolling down an article.
export function BackToTop() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    let frameId = 0;

    function checkScroll() {
      setVisible(window.scrollY > SHOW_AFTER_PX);
    }

    frameId = window.requestAnimationFrame(checkScroll);
    window.addEventListener("scroll", checkScroll, { passive: true });
    window.addEventListener("resize", checkScroll, { passive: true });

    return () => {
      window.cancelAnimationFrame(frameId);
      window.removeEventListener("scroll", checkScroll);
      window.removeEventListener("resize", checkScroll);
    };
  }, []);

  function handleLaunchTop() {
    emitBlogSfx("click");
    const prefersReduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    window.scrollTo({
      top: 0,
      behavior: prefersReduced ? "auto" : "smooth",
    });
  }

  const buttonClass = visible
    ? `pixel-button ${styles.thruster} ${styles.visible}`
    : `pixel-button ${styles.thruster}`;

  return (
    <button
      type="button"
      onClick={handleLaunchTop}
      className={buttonClass}
      aria-label="Back to top"
      aria-hidden={!visible}
      tabIndex={visible ? 0 : -1}
    >
      <span className={styles.arrow} aria-hidden="true">↑</span>
      <span>TOP</span>
    </button>
  );
}
