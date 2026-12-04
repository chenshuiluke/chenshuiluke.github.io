"use client";

import { useEffect, useState } from "react";
import styles from "./ReadingProgress.module.css";

// The thin bar across the top of a blog post that fills up as you scroll
// down, showing how far through the page you are.
export function ReadingProgress() {
  const [percentRead, setPercentRead] = useState(0);

  useEffect(() => {
    let frameId = 0;

    function measure() {
      const page = document.documentElement;
      const furthestScroll = page.scrollHeight - page.clientHeight;
      if (furthestScroll > 0) {
        const nextPercent = Math.max(0, Math.min(100, (page.scrollTop / furthestScroll) * 100));
        setPercentRead(nextPercent);
      } else {
        setPercentRead(0);
      }
    }

    function scheduleMeasure() {
      if (frameId !== 0) {
        return;
      }
      frameId = window.requestAnimationFrame(() => {
        frameId = 0;
        measure();
      });
    }

    const initFrame = window.requestAnimationFrame(measure);
    window.addEventListener("scroll", scheduleMeasure, { passive: true });
    window.addEventListener("resize", scheduleMeasure, { passive: true });

    return () => {
      window.cancelAnimationFrame(initFrame);
      if (frameId !== 0) {
        window.cancelAnimationFrame(frameId);
      }
      window.removeEventListener("scroll", scheduleMeasure);
      window.removeEventListener("resize", scheduleMeasure);
    };
  }, []);

  const barClass = percentRead > 0.5 ? `${styles.bar} ${styles.barActive}` : styles.bar;

  return (
    <div className={styles.track} aria-hidden="true">
      <div className={barClass} style={{ width: `${percentRead}%` }} />
    </div>
  );
}
