"use client";

import { useEffect, useRef, useState } from "react";
import styles from "./SiteChrome.module.css";

// Fixed Observatory viewport framing, live Kingston local clock, and ambient
// cursor starlight aura.
//
// Both layers are purely decorative (pointer-events: none, aria-hidden).
// On narrow screens (< 1025px) the corner brackets and Kingston coordinates
// hide automatically so mobile layouts stay uncluttered. The cursor aura
// runs only on fine-pointer desktops when reduced motion is not requested.

const AURA_HALF_SIZE = 260; // pixels (half of the 520px radial glow box)
const CLOCK_REFRESH_MS = 15000; // refresh Kingston clock every 15 seconds

// Formats the current local time in Kingston, Jamaica (EST, 24-hour HH:MM).
function formatKingstonClock(): string {
  try {
    return new Intl.DateTimeFormat("en-US", {
      timeZone: "America/Jamaica",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    }).format(new Date());
  } catch {
    return "";
  }
}

// Renders the subtle desktop HUD frame, Kingston clock, and cursor starlight aura.
export function ObservatoryHud() {
  const auraRef = useRef<HTMLDivElement>(null);
  const [kingstonTime, setKingstonTime] = useState("");

  useEffect(() => {
    // Update asynchronously after mount so SSR and first hydration paint match cleanly.
    const initialTimer = window.setTimeout(() => {
      setKingstonTime(formatKingstonClock());
    }, 0);
    const interval = window.setInterval(() => {
      setKingstonTime(formatKingstonClock());
    }, CLOCK_REFRESH_MS);

    return () => {
      window.clearTimeout(initialTimer);
      window.clearInterval(interval);
    };
  }, []);

  useEffect(() => {
    const auraNode = auraRef.current;
    if (!auraNode) {
      return;
    }
    const finePointer = matchMedia("(hover: hover) and (pointer: fine)");
    const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
    if (!finePointer.matches || reducedMotion.matches) {
      return;
    }

    let pendingFrame = 0;
    let targetX = -AURA_HALF_SIZE * 2;
    let targetY = -AURA_HALF_SIZE * 2;
    let isVisible = false;

    function paintAura() {
      pendingFrame = 0;
      if (!auraNode) {
        return;
      }
      const left = Math.round(targetX - AURA_HALF_SIZE);
      const top = Math.round(targetY - AURA_HALF_SIZE);
      auraNode.style.transform = `translate3d(${left}px, ${top}px, 0)`;
      if (!isVisible) {
        isVisible = true;
        auraNode.style.opacity = "1";
      }
    }

    function handlePointerMove(event: PointerEvent) {
      if (event.pointerType === "touch") {
        return;
      }
      targetX = event.clientX;
      targetY = event.clientY;
      if (pendingFrame === 0) {
        pendingFrame = requestAnimationFrame(paintAura);
      }
    }

    function handlePointerLeave() {
      if (!auraNode) {
        return;
      }
      isVisible = false;
      auraNode.style.opacity = "0";
    }

    window.addEventListener("pointermove", handlePointerMove, { passive: true });
    document.addEventListener("mouseleave", handlePointerLeave);
    return () => {
      if (pendingFrame !== 0) {
        cancelAnimationFrame(pendingFrame);
      }
      window.removeEventListener("pointermove", handlePointerMove);
      document.removeEventListener("mouseleave", handlePointerLeave);
    };
  }, []);

  const locationLabel = kingstonTime
    ? `18.0°N 76.8°W · KINGSTON · ${kingstonTime} EST`
    : "18.0°N 76.8°W · KINGSTON";

  return (
    <>
      <div ref={auraRef} className={styles.cursorAura} aria-hidden="true" />
      <div className={styles.hudFrame} aria-hidden="true">
        <span className={`${styles.bracket} ${styles.bracketTopLeft}`} />
        <span className={`${styles.bracket} ${styles.bracketTopRight}`} />
        <span className={`${styles.bracket} ${styles.bracketBottomLeft}`} />
        <span className={`${styles.bracket} ${styles.bracketBottomRight}`} />

        <div className={styles.hudReadoutLeft}>
          <span className={styles.hudPip} />
          <span>{locationLabel}</span>
        </div>

        <div className={styles.hudReadoutRight}>
          <span>OBSERVATORY // ⌘K DECK</span>
        </div>
      </div>
    </>
  );
}
