"use client";

import { Fragment, useState, type KeyboardEvent, type ReactNode } from "react";
import { CONSTELLATION_PICTURE, constellations, type Constellation } from "@/lib/constellations";
import { emitObservatorySfx } from "@/lib/cosmos-theme";
import styles from "./HeroSky.module.css";

const BADGE_WIDTH = 236;
const BADGE_HEIGHT = 48;

function AstrolabeBadge({
  constellation,
  discoveredCount,
  totalCount,
}: {
  constellation: Constellation;
  discoveredCount: number;
  totalCount: number;
}) {
  const [badgeX, badgeY] = constellation.badgePlace;
  const allDiscovered = discoveredCount >= totalCount;
  const statusLabel = allDiscovered
    ? `★ ${discoveredCount}/${totalCount} CHARTED`
    : `${constellation.coords} · ${discoveredCount}/${totalCount}`;

  return (
    <g className={styles.badge} aria-hidden="true">
      <rect className={styles.badgeShadow} x={badgeX + 4} y={badgeY + 4} width={BADGE_WIDTH} height={BADGE_HEIGHT} />
      <rect className={styles.badgeBg} x={badgeX} y={badgeY} width={BADGE_WIDTH} height={BADGE_HEIGHT} />
      <rect className={styles.badgeAccent} x={badgeX} y={badgeY} width={BADGE_WIDTH} height={3} />
      <rect className={allDiscovered ? styles.badgePipComplete : styles.badgePip} x={badgeX + 10} y={badgeY + 14} width={6} height={6} />
      <text className={styles.badgeTitle} x={badgeX + 24} y={badgeY + 21}>
        {constellation.magnitude} · {constellation.domain}
      </text>
      <text className={allDiscovered ? styles.badgeComplete : styles.badgeMeta} x={badgeX + 24} y={badgeY + 38}>
        {statusLabel}
      </text>
    </g>
  );
}

type ConstellationGroupProps = {
  constellation: Constellation;
  index: number;
  isActive: boolean;
  isPinned: boolean;
  discoveredCount: number;
  onActivate: (name: string) => void;
  onDeactivate: (name: string) => void;
  onTogglePin: (name: string) => void;
  onKeyDown: (event: KeyboardEvent<SVGGElement>, name: string) => void;
};

function ConstellationGroup({
  constellation, index, isActive, isPinned, discoveredCount, onActivate, onDeactivate, onTogglePin, onKeyDown,
}: ConstellationGroupProps) {
  const anchor = constellation.lines[0]?.[0];
  const delay = `${0.5 + index * 0.65}s`;
  const groupClass = isActive ? `${styles.constellation} ${styles.constellationActive}` : styles.constellation;

  return (
    <g
      className={groupClass}
      style={{ animationDelay: delay }}
      role="button"
      tabIndex={0}
      aria-label={`${constellation.name}: ${constellation.magnitude}, ${constellation.domain}`}
      aria-pressed={isPinned}
      data-constellation-hit="true"
      onMouseEnter={() => onActivate(constellation.name)}
      onMouseLeave={() => onDeactivate(constellation.name)}
      onFocus={() => onActivate(constellation.name)}
      onBlur={() => onDeactivate(constellation.name)}
      onClick={() => onTogglePin(constellation.name)}
      onKeyDown={(event) => onKeyDown(event, constellation.name)}
    >
      <rect
        className={styles.hitArea}
        x={constellation.bounds.x}
        y={constellation.bounds.y}
        width={constellation.bounds.width}
        height={constellation.bounds.height}
        data-constellation-hit="true"
      />
      {constellation.lines.map((line, lineIndex) => {
        const points = line.map((point) => point.join(",")).join(" ");
        return (
          <Fragment key={lineIndex}>
            <polyline className={styles.glowLine} points={points} pathLength={1} />
            <polyline className={styles.coreLine} points={points} pathLength={1} />
          </Fragment>
        );
      })}
      {isActive && constellation.stars.map((star, starIndex) => (
        <g key={starIndex} className={styles.activeStar}>
          <rect x={star[0] - 6} y={star[1] - 1} width={12} height={2} />
          <rect x={star[0] - 1} y={star[1] - 6} width={2} height={12} />
          <rect className={styles.activeStarCore} x={star[0] - 3} y={star[1] - 3} width={6} height={6} />
        </g>
      ))}
      {anchor && (
        <rect className={styles.reticle} x={anchor[0] - 8} y={anchor[1] - 8} width={16} height={16} />
      )}
      <text className={styles.label} x={constellation.namePlace[0]} y={constellation.namePlace[1]}>
        {constellation.name}
      </text>
      {isActive && (
        <AstrolabeBadge
          constellation={constellation}
          discoveredCount={discoveredCount}
          totalCount={constellations.length}
        />
      )}
    </g>
  );
}

// The top section of the home page: interactive astrolabe constellations, with
// the page's content (`children`) laid cleanly over them at higher z-index.
export function HeroSky({ children }: { children: ReactNode }) {
  const [hoveredName, setHoveredName] = useState<string | null>(null);
  const [pinnedName, setPinnedName] = useState<string | null>(null);
  const [discoveredNames, setDiscoveredNames] = useState<string[]>([]);
  const activeName = hoveredName ?? pinnedName;

  function markDiscovered(name: string) {
    setDiscoveredNames((list) => (list.includes(name) ? list : [...list, name]));
  }

  function activateConstellation(name: string) {
    if (activeName !== name) {
      emitObservatorySfx("constellation");
    }
    markDiscovered(name);
    setHoveredName(name);
  }

  function deactivateConstellation(name: string) {
    setHoveredName((current) => (current === name ? null : current));
  }

  function togglePin(name: string) {
    markDiscovered(name);
    if (pinnedName !== name) {
      emitObservatorySfx("constellation");
    }
    setPinnedName((current) => (current === name ? null : name));
  }

  function handleKeyDown(event: KeyboardEvent<SVGGElement>, name: string) {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      togglePin(name);
    } else if (event.key === "Escape") {
      setPinnedName(null);
      setHoveredName(null);
    }
  }

  return (
    <div className={styles.hero} data-hero-sky>
      <svg
        className={styles.constellations}
        viewBox={`0 0 ${CONSTELLATION_PICTURE.width} ${CONSTELLATION_PICTURE.height}`}
        fill="none"
        aria-label="Interactive constellations star chart"
      >
        {constellations.map((constellation, index) => (
          <ConstellationGroup
            key={constellation.name}
            constellation={constellation}
            index={index}
            isActive={activeName === constellation.name}
            isPinned={pinnedName === constellation.name}
            discoveredCount={discoveredNames.length}
            onActivate={activateConstellation}
            onDeactivate={deactivateConstellation}
            onTogglePin={togglePin}
            onKeyDown={handleKeyDown}
          />
        ))}
      </svg>
      {children}
    </div>
  );
}
