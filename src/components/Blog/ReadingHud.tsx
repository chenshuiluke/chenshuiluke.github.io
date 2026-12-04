"use client";

import { useEffect, useState } from "react";
import { emitBlogSfx } from "./blog-sfx";
import {
  DEFAULT_SCALE_INDEX,
  SCALE_STEPS,
  applyFocusMode,
  applyProseScale,
  collectArticleEntries,
  findActiveEntryId,
  formatMinutesLeft,
  measureScrollPercent,
  parseTotalMinutes,
  readStoredFocusMode,
  readStoredScaleIndex,
} from "./reading-hud-utils";
import type { TocEntry } from "./reading-hud-utils";
import styles from "./ReadingHud.module.css";

function HudControls({
  scaleIndex,
  focusMode,
  onDecreaseScale,
  onIncreaseScale,
  onToggleFocus,
}: {
  scaleIndex: number;
  focusMode: boolean;
  onDecreaseScale: () => void;
  onIncreaseScale: () => void;
  onToggleFocus: () => void;
}) {
  const scalePercent = Math.round(SCALE_STEPS[scaleIndex] * 100);
  const focusClass = focusMode
    ? `${styles.controlButton} ${styles.focusButton} ${styles.controlActive}`
    : `${styles.controlButton} ${styles.focusButton}`;

  return (
    <div className={styles.controlsRow}>
      <div className={styles.scaleGroup} role="group" aria-label="Article font size">
        <button
          type="button"
          onClick={onDecreaseScale}
          disabled={scaleIndex <= 0}
          className={styles.controlButton}
          aria-label="Decrease article font size"
        >
          A-
        </button>
        <span className={styles.scaleReadout} aria-live="polite">
          {scalePercent}%
        </span>
        <button
          type="button"
          onClick={onIncreaseScale}
          disabled={scaleIndex >= SCALE_STEPS.length - 1}
          className={styles.controlButton}
          aria-label="Increase article font size"
        >
          A+
        </button>
      </div>

      <button
        type="button"
        onClick={onToggleFocus}
        className={focusClass}
        aria-pressed={focusMode}
        aria-label="Toggle cosmic reading focus mode"
      >
        <span className={styles.focusPip} aria-hidden="true" />
        {focusMode ? "FOCUS ON" : "FOCUS"}
      </button>
    </div>
  );
}

function HudTocList({
  entries,
  hasHeadings,
  activeId,
}: {
  entries: TocEntry[];
  hasHeadings: boolean;
  activeId: string;
}) {
  if (entries.length === 0) {
    return null;
  }

  return (
    <nav className={styles.tocNav} aria-label={hasHeadings ? "Table of contents" : "Article sections"}>
      <div className={styles.tocTitle}>{hasHeadings ? "Contents" : "Sections"}</div>
      <ul className={styles.tocList}>
        {entries.map((entry) => {
          const isActive = entry.id === activeId;
          let linkClass = styles.tocLink;
          if (entry.level === 3) {
            linkClass = `${linkClass} ${styles.subLink}`;
          }
          if (isActive) {
            linkClass = `${linkClass} ${styles.activeLink}`;
          }
          return (
            <li key={entry.id}>
              <a
                href={`#${entry.id}`}
                className={linkClass}
                aria-current={isActive ? "location" : undefined}
              >
                {entry.label}
              </a>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

function useReadingTelemetry() {
  const [entries, setEntries] = useState<TocEntry[]>([]);
  const [hasHeadings, setHasHeadings] = useState(false);
  const [activeId, setActiveId] = useState("");
  const [percent, setPercent] = useState(0);
  const [scaleIndex, setScaleIndex] = useState(DEFAULT_SCALE_INDEX);
  const [focusMode, setFocusMode] = useState(false);

  useEffect(() => {
    let frameId = 0;
    let initFrame = 0;
    let currentEntries: TocEntry[] = [];
    let listenersAttached = false;
    const desktopQuery = window.matchMedia("(min-width: 1280px)");

    function syncProgress() {
      const nextPercent = measureScrollPercent();
      setPercent(nextPercent);
      setActiveId(findActiveEntryId(currentEntries));
      if (nextPercent >= 98) {
        document.documentElement.dataset.readingComplete = "true";
      } else {
        delete document.documentElement.dataset.readingComplete;
      }
    }

    function scheduleSync() {
      if (frameId !== 0) {
        return;
      }
      frameId = window.requestAnimationFrame(() => {
        frameId = 0;
        syncProgress();
      });
    }

    function detachDesktopListeners() {
      if (!listenersAttached) {
        return;
      }
      listenersAttached = false;
      window.removeEventListener("scroll", scheduleSync);
      window.removeEventListener("resize", scheduleSync);
      delete document.documentElement.dataset.readingFocus;
      delete document.documentElement.dataset.readingComplete;
    }

    function attachDesktopListeners() {
      if (listenersAttached) {
        return;
      }
      listenersAttached = true;
      const collected = collectArticleEntries();
      currentEntries = collected.entries;
      setEntries(collected.entries);
      setHasHeadings(collected.hasHeadings);

      const storedScaleIndex = readStoredScaleIndex();
      setScaleIndex(storedScaleIndex);
      document.documentElement.style.setProperty("--prose-scale", String(SCALE_STEPS[storedScaleIndex]));

      const storedFocus = readStoredFocusMode();
      setFocusMode(storedFocus);
      if (storedFocus) {
        document.documentElement.dataset.readingFocus = "true";
      }

      syncProgress();
      window.addEventListener("scroll", scheduleSync, { passive: true });
      window.addEventListener("resize", scheduleSync, { passive: true });
    }

    function handleViewportChange() {
      if (desktopQuery.matches) {
        attachDesktopListeners();
      } else {
        detachDesktopListeners();
      }
    }

    initFrame = window.requestAnimationFrame(handleViewportChange);
    desktopQuery.addEventListener("change", handleViewportChange);

    return () => {
      window.cancelAnimationFrame(initFrame);
      if (frameId !== 0) {
        window.cancelAnimationFrame(frameId);
      }
      desktopQuery.removeEventListener("change", handleViewportChange);
      detachDesktopListeners();
    };
  }, []);

  return {
    entries,
    hasHeadings,
    activeId,
    percent,
    scaleIndex,
    setScaleIndex,
    focusMode,
    setFocusMode,
  };
}

// Desktop sticky Observatory Reading HUD: live % read & minutes-left telemetry,
// A-/A+ prose scaling, Focus Mode veil toggle, completion glow, and scroll-spy TOC.
export function ReadingHud({ readingTime }: { readingTime: string }) {
  const {
    entries,
    hasHeadings,
    activeId,
    percent,
    scaleIndex,
    setScaleIndex,
    focusMode,
    setFocusMode,
  } = useReadingTelemetry();

  const totalMinutes = parseTotalMinutes(readingTime);
  const isComplete = percent >= 98;

  function handleStepScale(delta: number) {
    const nextIndex = Math.max(0, Math.min(SCALE_STEPS.length - 1, scaleIndex + delta));
    if (nextIndex === scaleIndex) {
      return;
    }
    setScaleIndex(nextIndex);
    applyProseScale(SCALE_STEPS[nextIndex]);
    emitBlogSfx("click");
  }

  function handleToggleFocus() {
    const nextFocus = !focusMode;
    setFocusMode(nextFocus);
    applyFocusMode(nextFocus);
    emitBlogSfx("click");
  }

  const paddedPercent = String(percent).padStart(2, "0");
  const cardClass = isComplete ? `pixel-panel ${styles.card} ${styles.cardComplete}` : `pixel-panel ${styles.card}`;
  const etaLabel = formatMinutesLeft(totalMinutes, percent);

  return (
    <aside className={styles.rail} aria-label="Reading telemetry, controls, and outline">
      <div className={cardClass}>
        <div className={styles.topBar}>
          <span className={styles.label}>
            <span className={isComplete ? `${styles.pip} ${styles.pipComplete}` : styles.pip} aria-hidden="true" />
            Reading HUD
          </span>
          <span className={styles.percent}>{paddedPercent}%</span>
        </div>

        <div className={styles.meterTrack} aria-hidden="true">
          <div className={styles.meterFill} style={{ width: `${percent}%` }} />
        </div>

        <div className={styles.metaLine}>
          <span className={isComplete ? styles.completeTag : styles.etaTag}>{etaLabel}</span>
          <span>{readingTime}</span>
        </div>

        <HudControls
          scaleIndex={scaleIndex}
          focusMode={focusMode}
          onDecreaseScale={() => handleStepScale(-1)}
          onIncreaseScale={() => handleStepScale(1)}
          onToggleFocus={handleToggleFocus}
        />

        <HudTocList entries={entries} hasHeadings={hasHeadings} activeId={activeId} />
      </div>
    </aside>
  );
}
