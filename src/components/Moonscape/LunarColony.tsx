import styles from "./Moonscape.module.css";

// Pixel-art structures populating the lunar observatory horizon:
// a crescent ringed planet rising behind the spires, a cruising lunar rover
// with a soft headlight beam, the lander with sweeping telemetry dish and flag,
// and a waving pixel astronaut planted beside the flag.

export function HorizonPlanet() {
  const planetX = 132;
  const planetY = 6;
  return (
    <g aria-hidden="true">
      {/* Subtle atmospheric halo behind the rising ringed planet */}
      <rect x={planetX - 4} y={planetY - 2} width="24" height="16" fill="var(--violet)" opacity="0.14" />
      <rect x={planetX - 2} y={planetY - 1} width="20" height="14" fill="var(--cyan)" opacity="0.14" />

      {/* Back half of tilted pixel ring */}
      <rect x={planetX - 7} y={planetY + 7} width="5" height="1" fill="var(--violet)" opacity="0.7" />
      <rect x={planetX - 5} y={planetY + 6} width="4" height="1" fill="var(--cyan)" opacity="0.55" />
      <rect x={planetX + 16} y={planetY + 4} width="6" height="1" fill="var(--cyan)" opacity="0.65" />
      <rect x={planetX + 18} y={planetY + 3} width="5" height="1" fill="var(--gold)" opacity="0.5" />

      {/* Dark night hemisphere of planet */}
      <rect x={planetX + 4} y={planetY} width="8" height="14" fill="var(--space)" />
      <rect x={planetX + 2} y={planetY + 1} width="12" height="12" fill="var(--space)" />
      <rect x={planetX + 1} y={planetY + 3} width="14" height="9" fill="var(--space)" />

      {/* Sunlit crescent rim (theme-reactive across all 4 cosmos modes) */}
      <rect x={planetX + 4} y={planetY} width="6" height="1" fill="var(--cyan-soft)" />
      <rect x={planetX + 2} y={planetY + 1} width="5" height="1" fill="var(--cyan-soft)" />
      <rect x={planetX + 1} y={planetY + 2} width="4" height="2" fill="var(--cyan)" />
      <rect x={planetX + 1} y={planetY + 4} width="3" height="4" fill="var(--cyan)" />
      <rect x={planetX + 2} y={planetY + 8} width="3" height="2" fill="var(--violet)" opacity="0.85" />
      <rect x={planetX + 5} y={planetY + 1} width="4" height="1" fill="var(--gold-bright)" opacity="0.7" />
      <rect x={planetX + 3} y={planetY + 3} width="2" height="3" fill="var(--violet)" opacity="0.45" />

      {/* Front crossing ring */}
      <rect x={planetX - 5} y={planetY + 8} width="6" height="1" fill="var(--gold)" opacity="0.82" />
      <rect x={planetX + 1} y={planetY + 7} width="7" height="1" fill="var(--cyan-soft)" opacity="0.9" />
      <rect x={planetX + 8} y={planetY + 6} width="7" height="1" fill="var(--gold-bright)" opacity="0.88" />
      <rect x={planetX + 15} y={planetY + 5} width="5" height="1" fill="var(--warm)" opacity="0.72" />
    </g>
  );
}

export function LunarRover() {
  const roverY = 31;
  return (
    <g className={styles.rover} aria-hidden="true">
      {/* Stepped pixel headlight cone casting warm starlight forward */}
      <rect x="9" y={roverY + 2} width="4" height="1" fill="var(--gold-bright)" opacity="0.48" />
      <rect x="13" y={roverY + 1} width="5" height="3" fill="var(--gold-bright)" opacity="0.24" />
      <rect x="18" y={roverY} width="6" height="5" fill="var(--gold)" opacity="0.12" />
      <rect x="24" y={roverY} width="5" height="5" fill="var(--cyan-soft)" opacity="0.07" />

      {/* Mini solar mast & glowing sensor tip */}
      <rect x="2" y={roverY - 2} width="1" height="3" fill="#9ca6cc" />
      <rect x="1" y={roverY - 2} width="3" height="1" fill="var(--cyan)" />

      {/* Chassis, gold body, headlamp, and chunky lunar wheels */}
      <rect x="1" y={roverY + 1} width="7" height="2" fill="var(--gold)" />
      <rect x="2" y={roverY + 1} width="5" height="1" fill="var(--gold-bright)" />
      <rect x="6" y={roverY} width="2" height="1" fill="#e2e8fa" />
      <rect x="8" y={roverY + 2} width="1" height="1" fill="#fff6d6" />
      <rect x="1" y={roverY + 3} width="2" height="2" fill="#8f9bc4" />
      <rect x="6" y={roverY + 3} width="2" height="2" fill="#8f9bc4" />
      <rect x="4" y={roverY + 3} width="1" height="1" fill="#525d94" />
    </g>
  );
}

export function LanderAndFlag({
  landerX,
  landerGround,
  dishGround,
}: {
  landerX: number;
  landerGround: number;
  dishGround: number;
}) {
  return (
    <g>
      {/* Telemetry radar dish mounted beside the lander with stepped scan waves */}
      <rect x={landerX - 8} y={dishGround - 4} width="1" height="4" fill="#8f9bc4" />
      <rect x={landerX - 10} y={dishGround - 6} width="4" height="1" fill="#dbe2fa" />
      <rect x={landerX - 9} y={dishGround - 5} width="3" height="1" fill="#9ca8d4" />
      <rect x={landerX - 9} y={dishGround - 7} width="1" height="1" fill="var(--cyan)" />
      <g className={styles.scanWaveA}>
        <rect x={landerX - 11} y={dishGround - 9} width="2" height="1" fill="var(--cyan-soft)" />
      </g>
      <g className={styles.scanWaveB}>
        <rect x={landerX - 13} y={dishGround - 11} width="3" height="1" fill="var(--cyan)" opacity="0.8" />
        <rect x={landerX - 10} y={dishGround - 10} width="1" height="1" fill="var(--cyan)" opacity="0.8" />
      </g>
      <g className={styles.scanWaveC}>
        <rect x={landerX - 15} y={dishGround - 13} width="4" height="1" fill="var(--cyan)" opacity="0.48" />
        <rect x={landerX - 11} y={dishGround - 12} width="1" height="1" fill="var(--cyan)" opacity="0.48" />
      </g>

      {/* Subtle boot tracks from the lander steps to the flag */}
      <rect x={landerX + 14} y={landerGround + 1} width="1" height="1" fill="#181e3f" />
      <rect x={landerX + 16} y={landerGround + 2} width="1" height="1" fill="#181e3f" />
      <rect x={landerX + 18} y={landerGround + 1} width="1" height="1" fill="#181e3f" />

      {/* Warm reflection on the regolith beneath the lander hull */}
      <rect x={landerX + 1} y={landerGround} width="10" height="1" fill="var(--gold)" opacity="0.32" />
      <rect x={landerX + 3} y={landerGround + 1} width="6" height="1" fill="var(--warm)" opacity="0.22" />

      {/* Flag pole and two-frame crisp waving flag */}
      <rect x={landerX + 20} y={landerGround - 11} width="1" height="11" fill="#e2e8fa" />
      <g className={styles.flagFrameA}>
        <rect x={landerX + 21} y={landerGround - 11} width="6" height="4" fill="var(--warm)" />
        <rect x={landerX + 21} y={landerGround - 10} width="4" height="1" fill="var(--gold-bright)" />
        <rect x={landerX + 25} y={landerGround - 8} width="2" height="1" fill="var(--warm-deep)" />
      </g>
      <g className={styles.flagFrameB}>
        <rect x={landerX + 21} y={landerGround - 11} width="3" height="4" fill="var(--warm)" />
        <rect x={landerX + 24} y={landerGround - 10} width="3" height="4" fill="var(--warm)" />
        <rect x={landerX + 21} y={landerGround - 10} width="3" height="1" fill="var(--gold-bright)" />
        <rect x={landerX + 24} y={landerGround - 9} width="2" height="1" fill="var(--gold-bright)" />
        <rect x={landerX + 24} y={landerGround - 7} width="3" height="1" fill="var(--warm-deep)" />
      </g>

      {/* Lander: cabin, luminous viewport, gold hull, legs, aerial, and haloed beacon */}
      <rect x={landerX + 3} y={landerGround - 11} width="6" height="4" fill="#e2e8fa" />
      <rect x={landerX + 3} y={landerGround - 11} width="6" height="1" fill="#ffffff" opacity="0.55" />
      <rect x={landerX + 5} y={landerGround - 10} width="2" height="2" fill="var(--cyan)" />
      <rect x={landerX + 5} y={landerGround - 10} width="1" height="1" fill="#e3faff" />
      <rect x={landerX + 1} y={landerGround - 7} width="10" height="4" fill="var(--gold)" />
      <rect x={landerX + 1} y={landerGround - 5} width="10" height="2" fill="#b9863c" />
      <rect x={landerX + 4} y={landerGround - 3} width="4" height="1" fill="#6874a6" />
      <rect x={landerX} y={landerGround - 3} width="1" height="3" fill="#9ca6cc" />
      <rect x={landerX + 11} y={landerGround - 3} width="1" height="3" fill="#9ca6cc" />
      <rect x={landerX - 1} y={landerGround - 1} width="3" height="1" fill="#e2e8fa" />
      <rect x={landerX + 10} y={landerGround - 1} width="3" height="1" fill="#e2e8fa" />
      <rect x={landerX + 5} y={landerGround - 14} width="1" height="3" fill="#9ca6cc" />
      <g className={styles.beacon}>
        <rect x={landerX + 3} y={landerGround - 17} width="5" height="4" fill="#ff5f6a" opacity="0.3" />
        <rect x={landerX + 4} y={landerGround - 16} width="3" height="2" fill="#ff5f6a" />
        <rect x={landerX + 5} y={landerGround - 16} width="1" height="1" fill="#ffe0e4" />
      </g>
    </g>
  );
}

export function PixelAstronaut({ astroX, astroGround }: { astroX: number; astroGround: number }) {
  return (
    <g aria-hidden="true">
      {/* Ground shadow under boots */}
      <rect x={astroX} y={astroGround} width="4" height="1" fill="#181e3f" opacity="0.8" />

      {/* Oxygen pack, boots, torso, and theme-tinted mission stripe */}
      <rect x={astroX} y={astroGround - 5} width="1" height="3" fill="#8f9bc4" />
      <rect x={astroX + 1} y={astroGround - 2} width="1" height="2" fill="#d7dff5" />
      <rect x={astroX + 3} y={astroGround - 2} width="1" height="2" fill="#d7dff5" />
      <rect x={astroX + 1} y={astroGround - 5} width="3" height="3" fill="#edf2ff" />
      <rect x={astroX + 1} y={astroGround - 4} width="3" height="1" fill="var(--warm)" />

      {/* Helmet and gilded reflective visor */}
      <rect x={astroX + 1} y={astroGround - 8} width="3" height="3" fill="#f7faff" />
      <rect x={astroX + 2} y={astroGround - 7} width="2" height="1" fill="var(--gold-bright)" />
      <rect x={astroX + 2} y={astroGround - 7} width="1" height="1" fill="var(--cyan-soft)" />

      {/* Two-frame crisp waving right arm */}
      <g className={styles.waveArmA}>
        <rect x={astroX + 4} y={astroGround - 6} width="1" height="2" fill="#edf2ff" />
        <rect x={astroX + 5} y={astroGround - 7} width="1" height="1" fill="var(--gold-bright)" />
      </g>
      <g className={styles.waveArmB}>
        <rect x={astroX + 4} y={astroGround - 5} width="1" height="1" fill="#edf2ff" />
        <rect x={astroX + 5} y={astroGround - 6} width="1" height="1" fill="var(--gold-bright)" />
      </g>
    </g>
  );
}
