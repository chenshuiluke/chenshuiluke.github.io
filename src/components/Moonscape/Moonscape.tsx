import { mulberry32 } from "@/lib/pixel-sky";
import { EMAIL, GITHUB_URL } from "@/lib/site";
import styles from "./Moonscape.module.css";

/*
 * The ground every page ends on: two pixel ridgelines, a few craters, and a
 * small lander with a flag. It is one SVG, 480 art pixels wide and 48 tall,
 * shown at 4 screen pixels per art pixel and cropped at the sides on narrow screens.
 */

const WIDTH = 480;
const HEIGHT = 48;

// A stepped skyline: flat stretches of random length at random heights.
// Returns the height of the ground at every column.
function ridge(seed: number, lowest: number, highest: number, longestStep: number) {
  const random = mulberry32(seed);
  const heights: number[] = [];
  let height = (lowest + highest) / 2;
  while (heights.length < WIDTH) {
    height = Math.max(lowest, Math.min(highest, height + Math.round((random() - 0.5) * 6)));
    const run = 3 + Math.floor(random() * longestStep);
    for (let i = 0; i < run && heights.length < WIDTH; i++) heights.push(height);
  }
  return heights;
}

// A ridge as its flat stretches: where each starts and ends, and how far down
// from the top of the picture its surface is. Paths are built from these, so
// the page carries a few dozen numbers rather than one shape per pixel.
function flats(heights: number[]) {
  const runs: { start: number; end: number; y: number }[] = [];
  heights.forEach((height, x) => {
    const last = runs[runs.length - 1];
    if (last && last.y === HEIGHT - height) last.end = x + 1;
    else runs.push({ start: x, end: x + 1, y: HEIGHT - height });
  });
  return runs;
}
// The ridge's silhouette, filled down to the bottom edge.
const outline = (heights: number[]) =>
  `M0,${HEIGHT}` + flats(heights).map(({ end, y }) => `V${y}H${end}`).join("") + `V${HEIGHT}Z`;
// A one-pixel strip along the ridge's surface, `down` pixels below the top edge.
const surface = (heights: number[], down = 0) =>
  flats(heights).map(({ start, end, y }) => `M${start},${y + down}H${end}v1H${start}z`).join("");

const FAR = ridge(5, 26, 40, 14);
const NEAR = ridge(9, 19, 25, 22);
const LANDER_X = 262;
const landerGround = HEIGHT - NEAR[LANDER_X + 5];

const craterRandom = mulberry32(21);
const CRATERS = Array.from({ length: 16 }, () => {
  const x = Math.floor(craterRandom() * (WIDTH - 12));
  const width = 4 + Math.floor(craterRandom() * 7);
  // Somewhere between the ground's surface and the bottom edge.
  const y = HEIGHT - NEAR[x] + 3 + Math.floor(craterRandom() * (NEAR[x] - 6));
  return { x, y, width };
});

// `showLinks` adds the Contact / GitHub / RSS links that sit on the ground.
export function Moonscape({ showLinks }: { showLinks: boolean }) {
  return (
    <footer className={styles.ground}>
      <svg
        className={styles.art}
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        preserveAspectRatio="xMidYMax slice"
        shapeRendering="crispEdges"
        aria-hidden="true"
      >
        <path d={outline(FAR)} fill="#171c3a" />
        {/* A lighter line along each ridge's top edge, where the light catches it. */}
        <path d={surface(FAR)} fill="#2b3262" />
        <path d={outline(NEAR)} fill="#2a2f52" />
        <path d={surface(NEAR)} fill="#6a71a0" />
        <path d={surface(NEAR, 1)} fill="#41477a" opacity="0.6" />
        {CRATERS.map(({ x, y, width }, i) => (
          <g key={i}>
            <rect x={x} y={y} width={width} height="2" fill="#1c2042" />
            <rect x={x + 1} y={y + 2} width={width} height="1" fill="#474d80" />
          </g>
        ))}

        {/* Flag. */}
        <rect x={LANDER_X + 20} y={landerGround - 11} width="1" height="11" fill="#d7dcf0" />
        <rect x={LANDER_X + 21} y={landerGround - 11} width="6" height="4" fill="#e07a50" />
        <rect x={LANDER_X + 21} y={landerGround - 10} width="3" height="1" fill="#ffd29c" />

        {/* Lander: cabin, gold foil body, legs and feet, and a blinking light on top. */}
        <rect x={LANDER_X + 3} y={landerGround - 11} width="6" height="4" fill="#d7dcf0" />
        <rect x={LANDER_X + 5} y={landerGround - 10} width="2" height="2" fill="#35a7c8" />
        <rect x={LANDER_X + 1} y={landerGround - 7} width="10" height="4" fill="#e9c46a" />
        <rect x={LANDER_X + 1} y={landerGround - 5} width="10" height="2" fill="#b98a3e" />
        <rect x={LANDER_X} y={landerGround - 3} width="1" height="3" fill="#8f96b8" />
        <rect x={LANDER_X + 11} y={landerGround - 3} width="1" height="3" fill="#8f96b8" />
        <rect x={LANDER_X - 1} y={landerGround - 1} width="3" height="1" fill="#d7dcf0" />
        <rect x={LANDER_X + 10} y={landerGround - 1} width="3" height="1" fill="#d7dcf0" />
        <rect x={LANDER_X + 5} y={landerGround - 14} width="1" height="3" fill="#8f96b8" />
        <rect className={styles.beacon} x={LANDER_X + 4} y={landerGround - 16} width="3" height="2" fill="#ff5f6a" />
      </svg>
      {showLinks && (
        <nav className={styles.links} aria-label="Footer">
          {/* SpaceSimulation leans every [data-hole-text] element toward the black hole. */}
          <a href={`mailto:${EMAIL}`}><span data-hole-text>Contact</span></a>
          <a href={GITHUB_URL}><span data-hole-text>GitHub</span></a>
          {/* /rss.xml is written by velite.config.ts each time the site is built. */}
          <a href="/rss.xml"><span data-hole-text>RSS</span></a>
        </nav>
      )}
    </footer>
  );
}
