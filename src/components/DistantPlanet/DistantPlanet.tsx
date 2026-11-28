import { PixelPlanet } from "@/components/PixelPlanet/PixelPlanet";
import styles from "./DistantPlanet.module.css";

// The volcanic planet that starts in the lower left of the home page.
export function DistantPlanet() {
  return (
    <div className={styles.planet} aria-hidden>
      <PixelPlanet kind="volcanic" />
    </div>
  );
}
