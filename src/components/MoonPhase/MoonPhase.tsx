import { PixelPlanet } from "@/components/PixelPlanet/PixelPlanet";
import styles from "./MoonPhase.module.css";

// The small faint moon that starts near the top of the home page.
export function MoonPhase() {
  return (
    <div className={styles.moon} aria-hidden>
      <PixelPlanet kind="moon" />
    </div>
  );
}
