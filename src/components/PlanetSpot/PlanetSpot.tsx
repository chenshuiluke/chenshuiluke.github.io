import type { CSSProperties } from "react";
import { PixelPlanet } from "@/components/PixelPlanet/PixelPlanet";
import type { PlanetKind } from "@/lib/pixel-planets";
import styles from "./PlanetSpot.module.css";

// Where a planet starts on the page. Once the page loads, SpaceSimulation moves
// the planet itself with gravity; this element stays put as its starting point.
export function PlanetSpot({ kind, style }: { kind: PlanetKind; style: CSSProperties }) {
  return (
    <div className={styles.spot} style={style}>
      <PixelPlanet kind={kind} />
    </div>
  );
}
