"use client";

import { useEffect, useState } from "react";
import styles from "./ReadingProgress.module.css";

// The thin bar across the top of a blog post that fills up as you scroll
// down, showing how far through the page you are.
export function ReadingProgress() {
  // How far down the page the visitor is, from 0 (the top) to 100 (the bottom).
  const [percentRead, setPercentRead] = useState(0);

  // Runs once, when the post appears: start watching for scrolling.
  useEffect(() => {
    function measure() {
      const page = document.documentElement;
      // How far it is possible to scroll: the page's full height, less the part that fits on screen.
      const furthestScroll = page.scrollHeight - page.clientHeight;
      if (furthestScroll > 0) {
        setPercentRead(page.scrollTop / furthestScroll * 100);
      } else {
        setPercentRead(0);
      }
    }
    measure();
    // "passive" promises the browser this will not block scrolling, which keeps scrolling smooth.
    window.addEventListener("scroll", measure, { passive: true });
    window.addEventListener("resize", measure);
    // React calls this when the post is left: stop watching.
    return () => {
      window.removeEventListener("scroll", measure);
      window.removeEventListener("resize", measure);
    };
  }, []);

  return (
    <div className={styles.track} aria-hidden="true">
      <div className={styles.bar} style={{ width: `${percentRead}%` }} />
    </div>
  );
}
