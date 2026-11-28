import type { ReactNode } from "react";
import { constellations, SKY_VIEW } from "@/lib/constellations";
import styles from "./HeroSky.module.css";

// The home page's constellations, wrapped around the page content. The stars
// themselves are drawn by Sky.tsx; this draws the lines and names.
// Planets inside one [data-gravity-system] start out orbiting each other (see SpaceSimulation).
export function HeroSky({ children }: { children: ReactNode }) {
  return (
    <div className={styles.hero} data-gravity-system data-hero-sky>
      <svg
        className={styles.constellations}
        viewBox={`0 0 ${SKY_VIEW.width} ${SKY_VIEW.height}`}
        fill="none"
        aria-hidden="true"
      >
        {constellations.map(({ name, label, lines }, i) => (
          <g key={name} className={styles.constellation} style={{ animationDelay: `${0.6 + i * 0.7}s` }}>
            {lines.map((line, j) => (
              // pathLength lets the CSS draw every line in over the same time, whatever its real length.
              <polyline key={j} points={line.map((point) => point.join(",")).join(" ")} pathLength={1} />
            ))}
            <text x={label[0]} y={label[1]}>{name}</text>
          </g>
        ))}
      </svg>
      {children}
    </div>
  );
}
