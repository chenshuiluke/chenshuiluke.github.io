import type { ReactNode } from "react";
import { CONSTELLATION_PICTURE, constellations } from "@/lib/constellations";
import styles from "./HeroSky.module.css";

// The top section of the home page: the constellations, with the page's
// content (`children`) laid over them.
//
// This file draws the constellations' lines and names. The stars on their
// points are drawn by Sky.tsx, which measures the [data-hero-sky] element
// below so that its stars land exactly on these lines.
//
// The shapes themselves are in src/lib/constellations.ts.
export function HeroSky({ children }: { children: ReactNode }) {
  return (
    <div className={styles.hero} data-hero-sky>
      <svg
        className={styles.constellations}
        viewBox={`0 0 ${CONSTELLATION_PICTURE.width} ${CONSTELLATION_PICTURE.height}`}
        fill="none"
        aria-hidden="true"
      >
        {constellations.map((constellation, index) => (
          // Each constellation draws itself in a little after the one before.
          <g key={constellation.name} className={styles.constellation} style={{ animationDelay: `${0.6 + index * 0.7}s` }}>
            {constellation.lines.map((line, lineIndex) => (
              // `points` wants the line written as "x,y x,y x,y".
              // pathLength={1} lets the CSS draw every line in over the same time, whatever its real length.
              <polyline key={lineIndex} points={line.map((point) => point.join(",")).join(" ")} pathLength={1} />
            ))}
            <text x={constellation.namePlace[0]} y={constellation.namePlace[1]}>{constellation.name}</text>
          </g>
        ))}
      </svg>
      {children}
    </div>
  );
}
