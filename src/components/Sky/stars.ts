// The sky's stars: where each one is, how big, and how it twinkles.
//
// Sky.tsx draws them. Nothing here changes while the site runs: these are
// just lists, worked out once when the page loads.
//
// Where the stars are comes from "random" numbers that are the same on every
// visit (randomNumbers in src/lib/pixel-art.ts), so the sky never changes.
// To get a different sky, change a `seed` number.
import { randomNumbers } from "@/lib/pixel-art";

// Scrolling stars are spread over a strip this many pixels tall.
export const STAR_FIELD_HEIGHT = 12000;
// A star is drawn if it is on screen or within this many pixels of it.
export const OFF_SCREEN_MARGIN = 80;

// A star that fades in and out.
export type Twinkle = {
  twinkleSeconds: number; // How long it takes to go from dim to bright.
  delay: number; // How long after the page loads it starts, in seconds, so they are not all in step.
};

// A star's colour temperature index into Sky.tsx's palette:
// 0 = base cream (--star), 1 = cool ice (--star-cool), 2 = warm gold (--star-warm), 3 = soft rose (--star-rose).
export type StarTint = 0 | 1 | 2 | 3;

function pickTint(roll: number): StarTint {
  if (roll < 0.54) {
    return 0;
  }
  if (roll < 0.76) {
    return 1;
  }
  if (roll < 0.91) {
    return 2;
  }
  return 3;
}

type ScrollingStar = Twinkle & {
  across: number; // How far across the screen: 0 is the left edge, 1 the right.
  down: number; // How far down the star field, in pixels.
  size: number; // pixels
  tint: StarTint;
};

// The three layers of scrolling stars, far to near. `holdsBack` is the share
// of the page's scrolling a layer does not follow: far-away things seem to
// move less, so the highest number looks furthest away.
export const SCROLLING_LAYERS = [
  { count: 96, holdsBack: 0.52, smallest: 1, largest: 2, brightness: 0.55, seed: 1 },
  { count: 58, holdsBack: 0.35, smallest: 1.5, largest: 3, brightness: 0.78, seed: 2 },
  { count: 30, holdsBack: 0.2, smallest: 2, largest: 4, brightness: 0.95, seed: 3 },
].map((layer) => {
  const random = randomNumbers(layer.seed);
  const tintRandom = randomNumbers(layer.seed + 100);
  const stars: ScrollingStar[] = [];
  for (let i = 0; i < layer.count; i++) {
    // The order of these lines matters: each one takes the next random number.
    const across = random();
    const down = random() * STAR_FIELD_HEIGHT;
    const size = layer.smallest + random() * (layer.largest - layer.smallest);
    const twinkleSeconds = 2 + random() * 3;
    const delay = random() * 4;
    const tint = pickTint(tintRandom());
    stars.push({ across, down, size, twinkleSeconds, delay, tint });
  }
  return { ...layer, stars };
});

// A star fixed to the page: it scrolls exactly with the page's content.
type PinnedStar = Twinkle & {
  across: number; // How far across the page: 0 is the left edge, 1 the right.
  down: number; // How far down the page: 0 is the top, 1 the bottom.
};

// Small square dots.
export const DOTS: (PinnedStar & { size: number; tint: StarTint })[] = [];
const dotRandom = randomNumbers(13);
const dotTintRandom = randomNumbers(113);
for (let i = 0; i < 150; i++) {
  const across = (dotRandom() * 99 + 0.5) / 100;
  const down = (dotRandom() * 99 + 0.5) / 100;
  const size = 2 + Math.floor(dotRandom() * 2) * 2; // 2 or 4 pixels
  const twinkleSeconds = 2.5 + dotRandom() * 4.5;
  const delay = dotRandom() * 4;
  const tint = pickTint(dotTintRandom());
  DOTS.push({ across, down, size, twinkleSeconds, delay, tint });
}

// Plus-shaped sparkles. Nearly half are big.
export const SPARKLES: (PinnedStar & { isBig: boolean; tint: StarTint })[] = [];
const sparkleRandom = randomNumbers(7);
const sparkleTintRandom = randomNumbers(107);
for (let i = 0; i < 44; i++) {
  const across = (sparkleRandom() * 96 + 2) / 100;
  const down = (sparkleRandom() * 98 + 1) / 100;
  const twinkleSeconds = 2.4 + sparkleRandom() * 3;
  const delay = sparkleRandom() * 4;
  const isBig = sparkleRandom() < 0.45;
  // One number is thrown away. An older version of the sparkles used it, and
  // skipping it here keeps every later sparkle where it has always been.
  sparkleRandom();
  const tint = pickTint(sparkleTintRandom());
  SPARKLES.push({ across, down, twinkleSeconds, delay, isBig, tint });
}

// Seven large coloured observatory beacon stars, placed by hand.
export const BRIGHT_STARS: (PinnedStar & { color: string; halo: string })[] = [
  { across: 0.17, down: 0.22, color: "#ffd89b", halo: "rgba(255, 216, 155, 0.28)", twinkleSeconds: 3.4, delay: 0 },
  { across: 0.79, down: 0.41, color: "#bfe6ff", halo: "rgba(103, 212, 246, 0.28)", twinkleSeconds: 4.2, delay: 1 },
  { across: 0.32, down: 0.72, color: "#fffaf0", halo: "rgba(240, 202, 125, 0.24)", twinkleSeconds: 5, delay: 2 },
  { across: 0.63, down: 0.17, color: "#ffb8d0", halo: "rgba(240, 131, 87, 0.26)", twinkleSeconds: 3.8, delay: 0.6 },
  { across: 0.06, down: 0.58, color: "#a8e8ff", halo: "rgba(103, 212, 246, 0.25)", twinkleSeconds: 4.6, delay: 1.4 },
  { across: 0.91, down: 0.14, color: "#f0ca7d", halo: "rgba(240, 202, 125, 0.25)", twinkleSeconds: 4.0, delay: 2.3 },
  { across: 0.88, down: 0.79, color: "#c9beff", halo: "rgba(154, 130, 245, 0.26)", twinkleSeconds: 4.4, delay: 0.9 },
];

// On phones the constellations are drawn 1.8 times wider than the screen, so
// they are not tiny. HeroSky.module.css does the same to the lines (180%).
export const CONSTELLATION_WIDTH_ON_PHONES = 1.8;
