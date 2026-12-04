import { keepBetween, randomNumbers } from "@/lib/pixel-art";
import { EMAIL, GITHUB_URL } from "@/lib/site";
import { HorizonPlanet, LanderAndFlag, LunarRover, PixelAstronaut } from "./LunarColony";
import styles from "./Moonscape.module.css";

/*
 * The living lunar colony at the bottom of every page: a crescent ringed
 * planet rising behind three stepped mountain ridges, a cruising lunar rover
 * with headlight beam, craters, moon-dust glints, a pixel lander with sweeping
 * telemetry radar dish, glowing viewport, haloed beacon, waving flag, and
 * waving pixel astronaut.
 *
 * Rendered as a 480x58 crisp-pixel SVG scaled 4x so every pixel is chunky.
 * All shapes use deterministic seeded random numbers and CSS theme tokens so
 * the horizon shifts seamlessly across observatory, aurora, supernova, and eclipse.
 */

const WIDTH = 480;
const HEIGHT = 58;

function makeHills(seed: number, lowest: number, highest: number, longestFlat: number) {
  const random = randomNumbers(seed);
  const heights: number[] = [];
  let height = (lowest + highest) / 2;
  while (heights.length < WIDTH) {
    const step = Math.round((random() - 0.5) * 6);
    height = keepBetween(height + step, lowest, highest);
    const flatLength = 3 + Math.floor(random() * longestFlat);
    for (let i = 0; i < flatLength && heights.length < WIDTH; i++) {
      heights.push(height);
    }
  }
  return heights;
}

type Flat = { start: number; end: number; top: number };

function flatsOf(heights: number[]) {
  const flats: Flat[] = [];
  for (let column = 0; column < heights.length; column++) {
    const top = HEIGHT - heights[column];
    const last = flats[flats.length - 1];
    if (last && last.top === top) {
      last.end = column + 1;
    } else {
      flats.push({ start: column, end: column + 1, top });
    }
  }
  return flats;
}

function solidHillsPath(heights: number[]) {
  let path = `M0,${HEIGHT}`;
  for (const flat of flatsOf(heights)) {
    path += `V${flat.top}H${flat.end}`;
  }
  return `${path}V${HEIGHT}Z`;
}

function surfaceLinePath(heights: number[], below: number) {
  let path = "";
  for (const flat of flatsOf(heights)) {
    path += `M${flat.start},${flat.top + below}H${flat.end}v1H${flat.start}z`;
  }
  return path;
}

// Three atmospheric depth layers: distant spires, mid ridges, and lit foreground ground.
const DISTANT_PEAKS = makeHills(2, 34, 46, 11);
const FAR_HILLS = makeHills(5, 25, 36, 14);
const NEAR_HILLS = makeHills(9, 17, 23, 22);

const LANDER_X = 262;
const LANDER_GROUND = HEIGHT - NEAR_HILLS[LANDER_X + 5];
const DISH_GROUND = HEIGHT - NEAR_HILLS[LANDER_X - 7];
const ASTRO_X = LANDER_X + 29;
const ASTRO_GROUND = HEIGHT - NEAR_HILLS[ASTRO_X + 2];

type Crater = { x: number; y: number; width: number };
const CRATERS: Crater[] = [];
const craterRandom = randomNumbers(21);
for (let i = 0; i < 16; i++) {
  const x = Math.floor(craterRandom() * (WIDTH - 12));
  const width = 4 + Math.floor(craterRandom() * 7);
  const y = HEIGHT - NEAR_HILLS[x] + 3 + Math.floor(craterRandom() * (NEAR_HILLS[x] - 6));
  CRATERS.push({ x, y, width });
}

type Pebble = { x: number; y: number; width: number };
const PEBBLES: Pebble[] = [];
const pebbleRandom = randomNumbers(42);
for (let i = 0; i < 14; i++) {
  const x = Math.floor(pebbleRandom() * (WIDTH - 4));
  const width = 1 + Math.floor(pebbleRandom() * 2);
  const y = HEIGHT - NEAR_HILLS[x] - 1;
  if (Math.abs(x - (LANDER_X + 12)) > 34) {
    PEBBLES.push({ x, y, width });
  }
}

type Glint = { x: number; y: number; tone: "gold" | "cyan"; phase: "a" | "b" };
const DUST_GLINTS: Glint[] = [];
const glintRandom = randomNumbers(77);
for (let i = 0; i < 10; i++) {
  const x = 18 + Math.floor(glintRandom() * (WIDTH - 36));
  const y = HEIGHT - NEAR_HILLS[x] + 1 + Math.floor(glintRandom() * 8);
  const tone = i % 2 === 0 ? "cyan" : "gold";
  const phase = i % 3 === 0 ? "b" : "a";
  DUST_GLINTS.push({ x, y, tone, phase });
}

export function Moonscape({ showLinks }: { showLinks: boolean }) {
  return (
    <footer className={styles.ground}>
      <svg
        className={styles.art}
        width={WIDTH}
        height={HEIGHT}
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        preserveAspectRatio="xMidYMax slice"
        shapeRendering="crispEdges"
        aria-hidden="true"
      >
        {/* Distant rising ringed planet peeking above the far spires */}
        <HorizonPlanet />

        {/* Distant atmospheric spires */}
        <path d={solidHillsPath(DISTANT_PEAKS)} fill="#101531" />
        <path d={surfaceLinePath(DISTANT_PEAKS, 0)} fill="#2a356b" />
        <path d={surfaceLinePath(DISTANT_PEAKS, 0)} fill="var(--cyan)" opacity="0.18" />
        <path d={surfaceLinePath(DISTANT_PEAKS, 1)} fill="#182048" />

        {/* Mid-ground observatory ridges */}
        <path d={solidHillsPath(FAR_HILLS)} fill="#192046" />
        <path d={surfaceLinePath(FAR_HILLS, 0)} fill="#43528f" />
        <path d={surfaceLinePath(FAR_HILLS, 0)} fill="var(--violet)" opacity="0.22" />
        <path d={surfaceLinePath(FAR_HILLS, 1)} fill="#263061" opacity="0.75" />

        {/* Cruising pixel lunar rover patrolling along the mid-ridge shelf */}
        <LunarRover />

        {/* Near foreground lunar ridge */}
        <path d={solidHillsPath(NEAR_HILLS)} fill="#262e59" />
        <path d={surfaceLinePath(NEAR_HILLS, 0)} fill="#8393c9" />
        <path d={surfaceLinePath(NEAR_HILLS, 0)} fill="var(--cyan-soft)" opacity="0.2" />
        <path d={surfaceLinePath(NEAR_HILLS, 1)} fill="#4e5a94" opacity="0.78" />
        <path d={surfaceLinePath(NEAR_HILLS, 2)} fill="#333c70" opacity="0.55" />
        <rect x="0" y={HEIGHT - 4} width={WIDTH} height="4" fill="#181e3f" opacity="0.65" />

        {/* Surface rocks along the near rim */}
        {PEBBLES.map((pebble, index) => (
          <rect key={index} x={pebble.x} y={pebble.y} width={pebble.width} height="1" fill="#6b79b0" />
        ))}

        {/* Craters with shadowed bowls and sunlit rims */}
        {CRATERS.map((crater, index) => (
          <g key={index}>
            <rect x={crater.x} y={crater.y} width={crater.width} height="2" fill="#191e40" />
            <rect x={crater.x + 1} y={crater.y + 2} width={crater.width} height="1" fill="#525d94" />
            <rect x={crater.x + 1} y={crater.y + 2} width="2" height="1" fill="#7786be" />
          </g>
        ))}

        {/* Subtle twinkling moon-dust starlight glints */}
        {DUST_GLINTS.map((glint, index) => (
          <rect
            key={index}
            x={glint.x}
            y={glint.y}
            width="1"
            height="1"
            fill={glint.tone === "cyan" ? "var(--cyan-soft)" : "var(--gold-bright)"}
            className={glint.phase === "a" ? styles.glintA : styles.glintB}
          />
        ))}

        <LanderAndFlag
          landerX={LANDER_X}
          landerGround={LANDER_GROUND}
          dishGround={DISH_GROUND}
        />
        <PixelAstronaut astroX={ASTRO_X} astroGround={ASTRO_GROUND} />
      </svg>
      {showLinks && (
        <nav className={styles.links} aria-label="Footer">
          <a href={`mailto:${EMAIL}`}><span data-hole-text>Contact</span></a>
          <a href={GITHUB_URL}><span data-hole-text>GitHub</span></a>
          <a href="/rss.xml"><span data-hole-text>RSS</span></a>
        </nav>
      )}
    </footer>
  );
}
