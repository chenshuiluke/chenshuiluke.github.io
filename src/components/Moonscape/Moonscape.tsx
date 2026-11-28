import { keepBetween, randomNumbers } from "@/lib/pixel-art";
import { EMAIL, GITHUB_URL } from "@/lib/site";
import styles from "./Moonscape.module.css";

/*
 * The ground every page ends on: two rows of stepped hills, a few craters,
 * and a small lander with a flag.
 *
 * It is one picture, 480 pixels wide and 48 tall, shown at four times that
 * size so each of its pixels is a chunky square. On narrow screens the sides
 * are cropped off.
 *
 * The hills are made by code from "random" numbers that are the same every
 * time (randomNumbers in src/lib/pixel-art.ts), so the ground never changes.
 *
 * The shapes are drawn as SVG paths. A path is a list of drawing commands:
 *   M x,y   move the pen to that point without drawing
 *   H x     draw straight across to that x        (lowercase h: across by that much)
 *   V y     draw straight up or down to that y    (lowercase v: down by that much)
 *   Z       close the shape, back to where it started
 */

const WIDTH = 480; // pixels
const HEIGHT = 48; // pixels

// Makes one row of hills: flat stretches of random length at random heights,
// like a city skyline. Returns the height of the ground, in pixels, at every
// column of the picture, left to right.
//   lowest, highest   the range of heights
//   longestFlat       the longest a flat stretch may be, roughly, in pixels
function makeHills(seed: number, lowest: number, highest: number, longestFlat: number) {
  const random = randomNumbers(seed);
  const heights: number[] = [];
  let height = (lowest + highest) / 2;
  while (heights.length < WIDTH) {
    // Step up or down by as much as 3 pixels, staying within the range.
    const step = Math.round((random() - 0.5) * 6);
    height = keepBetween(height + step, lowest, highest);
    const flatLength = 3 + Math.floor(random() * longestFlat);
    for (let i = 0; i < flatLength && heights.length < WIDTH; i++) {
      heights.push(height);
    }
  }
  return heights;
}

// One flat stretch of a row of hills.
type Flat = {
  start: number; // The column it starts at...
  end: number; // ...and the column just past its end.
  top: number; // How far its surface is below the top of the picture, in pixels.
};

// Turns a list of heights (one per column) into its flat stretches. Drawing
// one shape per stretch, instead of one per column, keeps the page small.
function flatsOf(heights: number[]) {
  const flats: Flat[] = [];
  for (let column = 0; column < heights.length; column++) {
    const top = HEIGHT - heights[column];
    const last = flats[flats.length - 1];
    if (last && last.top === top) {
      // Same height as the stretch before: make that one a column longer.
      last.end = column + 1;
    } else {
      flats.push({ start: column, end: column + 1, top });
    }
  }
  return flats;
}

// The path for a row of hills filled in solid, all the way down to the bottom edge.
function solidHillsPath(heights: number[]) {
  // Start at the bottom left corner...
  let path = `M0,${HEIGHT}`;
  // ...then for each flat stretch: go up or down to its surface, and across to its end...
  for (const flat of flatsOf(heights)) {
    path += `V${flat.top}H${flat.end}`;
  }
  // ...then down to the bottom right corner and close the shape.
  return `${path}V${HEIGHT}Z`;
}

// The path for a strip one pixel thick along the hills' surface, `below` pixels under the very top.
function surfaceLinePath(heights: number[], below: number) {
  let path = "";
  for (const flat of flatsOf(heights)) {
    // A rectangle one pixel tall: across the top, down one, back across the bottom, close.
    path += `M${flat.start},${flat.top + below}H${flat.end}v1H${flat.start}z`;
  }
  return path;
}

// The far hills are taller and darker; the near hills are lower and lighter.
const FAR_HILLS = makeHills(5, 26, 40, 14);
const NEAR_HILLS = makeHills(9, 19, 25, 22);

// The lander stands on the near hills, this many pixels from the left.
const LANDER_X = 262;
// How far the ground under the lander is below the top of the picture.
const LANDER_GROUND = HEIGHT - NEAR_HILLS[LANDER_X + 5];

// Sixteen craters scattered over the near hills.
type Crater = { x: number; y: number; width: number };
const CRATERS: Crater[] = [];
const craterRandom = randomNumbers(21);
for (let i = 0; i < 16; i++) {
  // The order of these lines matters: each one takes the next random number.
  const x = Math.floor(craterRandom() * (WIDTH - 12));
  const width = 4 + Math.floor(craterRandom() * 7);
  // Somewhere between the ground's surface there and the bottom edge of the picture.
  const y = HEIGHT - NEAR_HILLS[x] + 3 + Math.floor(craterRandom() * (NEAR_HILLS[x] - 6));
  CRATERS.push({ x, y, width });
}

// `showLinks` adds the Contact / GitHub / RSS links that sit on the ground.
// Each <rect> below is one rectangle: x and y are its top left corner.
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
        {/* The far hills, with a lighter line along their top edge where the light catches it. */}
        <path d={solidHillsPath(FAR_HILLS)} fill="#171c3a" />
        <path d={surfaceLinePath(FAR_HILLS, 0)} fill="#2b3262" />
        {/* The near hills, with a bright edge and a softer line just under it. */}
        <path d={solidHillsPath(NEAR_HILLS)} fill="#2a2f52" />
        <path d={surfaceLinePath(NEAR_HILLS, 0)} fill="#6a71a0" />
        <path d={surfaceLinePath(NEAR_HILLS, 1)} fill="#41477a" opacity="0.6" />

        {/* Each crater: a dark dent with a lit lip under it. */}
        {CRATERS.map((crater, index) => (
          <g key={index}>
            <rect x={crater.x} y={crater.y} width={crater.width} height="2" fill="#1c2042" />
            <rect x={crater.x + 1} y={crater.y + 2} width={crater.width} height="1" fill="#474d80" />
          </g>
        ))}

        {/* The flag: a pole, an orange flag, and a pale stripe on it. */}
        <rect x={LANDER_X + 20} y={LANDER_GROUND - 11} width="1" height="11" fill="#d7dcf0" />
        <rect x={LANDER_X + 21} y={LANDER_GROUND - 11} width="6" height="4" fill="#e07a50" />
        <rect x={LANDER_X + 21} y={LANDER_GROUND - 10} width="3" height="1" fill="#ffd29c" />

        {/* The lander: a cabin with a window, a gold body, two legs with feet, an aerial, and a blinking light. */}
        <rect x={LANDER_X + 3} y={LANDER_GROUND - 11} width="6" height="4" fill="#d7dcf0" />
        <rect x={LANDER_X + 5} y={LANDER_GROUND - 10} width="2" height="2" fill="#35a7c8" />
        <rect x={LANDER_X + 1} y={LANDER_GROUND - 7} width="10" height="4" fill="#e9c46a" />
        <rect x={LANDER_X + 1} y={LANDER_GROUND - 5} width="10" height="2" fill="#b98a3e" />
        <rect x={LANDER_X} y={LANDER_GROUND - 3} width="1" height="3" fill="#8f96b8" />
        <rect x={LANDER_X + 11} y={LANDER_GROUND - 3} width="1" height="3" fill="#8f96b8" />
        <rect x={LANDER_X - 1} y={LANDER_GROUND - 1} width="3" height="1" fill="#d7dcf0" />
        <rect x={LANDER_X + 10} y={LANDER_GROUND - 1} width="3" height="1" fill="#d7dcf0" />
        <rect x={LANDER_X + 5} y={LANDER_GROUND - 14} width="1" height="3" fill="#8f96b8" />
        <rect className={styles.beacon} x={LANDER_X + 4} y={LANDER_GROUND - 16} width="3" height="2" fill="#ff5f6a" />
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
