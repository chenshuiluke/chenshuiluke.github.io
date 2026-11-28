// The nebula behind every page, painted as pixel art: soft cloud shapes reduced
// to a handful of colours, with a dither pattern where one colour meets the next.
//
// Each cloud layer is a small picture ("tile") drawn at SKY_PIXEL screen pixels
// per art pixel and repeated to fill the screen. The tiles are made once; a few
// times a second their colours are re-picked so the cloud edges shimmer.
// Around the black hole the clouds are redrawn bent, as its gravity would bend their light.
import { holeOnScreen, lensReach, lightCameFrom } from "./black-hole";

export const SKY_PIXEL = 4;

// Seeded random numbers, so the sky is the same on every visit.
export function mulberry32(seed: number) {
  let s = seed;
  return () => {
    s |= 0;
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// The classic 4x4 ordered-dither pattern: a different threshold (0 to 1) for
// each pixel of a 4x4 block, so in-between shades become a regular checker.
export const DITHER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((n) => (n + 0.5) / 16);

// Colours run from barely-there to the bright core of a cloud.
const RAMPS = {
  violet: ["#121735", "#1b1d4b", "#282564", "#3b3082", "#56419e", "#7a5aba"],
  blue: ["#0e1a33", "#132647", "#1a355f", "#234a7c", "#32649a", "#4c86b4"],
  teal: ["#0c1f2c", "#0f2e3a", "#14434a", "#1c5e5e", "#2d8275", "#52a88c"],
  rose: ["#1d1430", "#33183f", "#521f4f", "#7a2c60", "#a84a78", "#d27a8e"],
};
type RampName = keyof typeof RAMPS;
const LEVELS = RAMPS.violet.length;

type LayerSpec = {
  seed: number;
  width: number; // Tile size in art pixels.
  height: number;
  blobs: number; // How many cloud-sized bumps fit across the tile.
  from: number; // Cloud starts where the noise rises above this (0 to 1)...
  to: number; // ...and reaches its brightest colour here.
  ramps: [RampName, RampName, RampName]; // Which colours different regions use.
  parallax: number; // Fraction of the page's scroll speed. Small means far away.
  driftSeconds: number; // Seconds per art pixel of sideways drift. Negative drifts left.
};

const LAYERS: LayerSpec[] = [
  { seed: 11, width: 384, height: 288, blobs: 3, from: 0.53, to: 0.8, ramps: ["violet", "blue", "teal"], parallax: 0.08, driftSeconds: 3 },
  { seed: 29, width: 320, height: 256, blobs: 4, from: 0.6, to: 0.84, ramps: ["rose", "violet", "blue"], parallax: 0.2, driftSeconds: -1.7 },
];

// A smooth random surface that repeats seamlessly, so tiles join without seams.
// Returns a function of (u, v), each running 0 to 1 across the tile.
export function tileableNoise(random: () => number, cellsX: number, cellsY: number) {
  const values = Float32Array.from({ length: cellsX * cellsY }, random);
  const at = (x: number, y: number) =>
    values[(((y % cellsY) + cellsY) % cellsY) * cellsX + (((x % cellsX) + cellsX) % cellsX)];
  return (u: number, v: number) => {
    const x = u * cellsX, y = v * cellsY;
    const x0 = Math.floor(x), y0 = Math.floor(y);
    const fx = x - x0, fy = y - y0;
    const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
    const top = at(x0, y0) + (at(x0 + 1, y0) - at(x0, y0)) * sx;
    const bottom = at(x0, y0 + 1) + (at(x0 + 1, y0 + 1) - at(x0, y0 + 1)) * sx;
    return top + (bottom - top) * sy;
  };
}

// Cloud thickness for every pixel of a tile: big soft shapes plus three finer
// layers of detail, sampled through a wobble so the edges come out wispy.
function cloudField({ seed, width, height, blobs }: LayerSpec) {
  const random = mulberry32(seed);
  const rows = (cells: number) => Math.max(1, Math.round(cells * height / width));
  const detail = [1, 2, 4, 8].map((scale) => tileableNoise(random, blobs * scale, rows(blobs * scale)));
  const wobbleX = tileableNoise(random, blobs, rows(blobs));
  const wobbleY = tileableNoise(random, blobs, rows(blobs));
  const region = tileableNoise(random, 2, 2);
  const thickness = new Float32Array(width * height);
  const regions = new Float32Array(width * height);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const u = x / width, v = y / height;
      const wu = u + (wobbleX(u, v) - 0.5) * 0.2, wv = v + (wobbleY(u, v) - 0.5) * 0.2;
      let sum = 0, weight = 0.5, total = 0;
      for (const noise of detail) {
        sum += noise(wu, wv) * weight;
        total += weight;
        weight /= 2;
      }
      thickness[y * width + x] = sum / total;
      regions[y * width + x] = region(u, v);
    }
  }
  return { thickness, regions };
}

// "#rrggbb" as one 32-bit pixel in the byte order canvas image data uses.
const pixelValue = (hex: string) => {
  const n = parseInt(hex.slice(1), 16);
  return (255 << 24 | (n & 255) << 16 | (n >> 8 & 255) << 8 | n >> 16) >>> 0;
};

function createLayer(spec: LayerSpec) {
  const tile = document.createElement("canvas");
  tile.width = spec.width;
  tile.height = spec.height;
  const context = tile.getContext("2d")!;
  const image = context.createImageData(spec.width, spec.height);
  const pixels = new Uint32Array(image.data.buffer);
  const { thickness, regions } = cloudField(spec);
  const colors = spec.ramps.flatMap((name) => RAMPS[name].map(pixelValue));

  // Everything about a pixel that never changes is worked out here, once:
  // its brightness level before breathing, which colour ramp its region uses,
  // and where it is in the slow swell-and-thin cycle.
  const size = spec.width * spec.height;
  const level = new Float32Array(size);
  const ramp = new Uint8Array(size);
  const swellSin = new Float32Array(size);
  const swellCos = new Float32Array(size);
  const BREATHING = 0.03 * LEVELS / (spec.to - spec.from);
  for (let y = 0, i = 0; y < spec.height; y++) {
    for (let x = 0; x < spec.width; x++, i++) {
      const dither = DITHER[(y & 3) * 4 + (x & 3)];
      level[i] = (thickness[i] - spec.from) / (spec.to - spec.from) * LEVELS + dither;
      // Regions blend into each other through the same dither.
      const region = regions[i] + (dither - 0.5) * 0.14;
      ramp[i] = (region < 0.42 ? 0 : region < 0.62 ? 1 : 2) * LEVELS;
      swellSin[i] = Math.sin(regions[i] * 12) * BREATHING;
      swellCos[i] = Math.cos(regions[i] * 12) * BREATHING;
    }
  }

  // Pick every pixel's colour for this moment.
  const paint = (seconds: number) => {
    // sin(time + place) split into parts, so no trigonometry runs per pixel.
    const sin = Math.sin(seconds * 0.6), cos = Math.cos(seconds * 0.6);
    for (let i = 0; i < size; i++) {
      const now = Math.floor(level[i] + sin * swellCos[i] + cos * swellSin[i]);
      pixels[i] = now <= 0 ? 0 : colors[ramp[i] + (now > LEVELS ? LEVELS : now) - 1];
    }
    context.putImageData(image, 0, 0);
  };
  return { spec, tile, paint, pixels };
}

// A cloud pixel made brighter or dimmer. Pixels are packed alpha-blue-green-red.
function scaleBrightness(pixel: number, by: number) {
  const red = Math.min(255, (pixel & 255) * by), green = Math.min(255, (pixel >> 8 & 255) * by), blue = Math.min(255, (pixel >> 16 & 255) * by);
  return (255 << 24 | blue << 16 | green << 8 | red) >>> 0;
}

export function createPixelSky() {
  const layers = LAYERS.map(createLayer);
  let paints = 0;
  let paintedAt = -Infinity;

  // A small picture of the clouds around the black hole, bent by its gravity.
  const lens = document.createElement("canvas");
  const lensContext = lens.getContext("2d")!;
  let lensImage = lensContext.createImageData(1, 1);

  // Redraw the square of sky around the hole. For every art pixel in it, work
  // out where that light really came from and copy the cloud colour from there.
  // `placed` says where each layer's tiles currently start on screen.
  const bendClouds = (context: CanvasRenderingContext2D, placed: { left: number; top: number }[]) => {
    const { x: holeX, y: holeY, ring, shadow } = holeOnScreen;
    const reach = lensReach();
    const cells = Math.ceil(reach / SKY_PIXEL) * 2;
    // Line the picture's pixels up with the far layer's, so the edges of the square don't show.
    const snap = (hole: number, start: number) =>
      Math.round((hole - start) / SKY_PIXEL) * SKY_PIXEL + start - cells / 2 * SKY_PIXEL;
    const left = snap(holeX, placed[0].left), top = snap(holeY, placed[0].top);
    if (lens.width !== cells) {
      lens.width = lens.height = cells;
      lensImage = lensContext.createImageData(cells, cells);
    }
    const out = new Uint32Array(lensImage.data.buffer);
    for (let row = 0, i = 0; row < cells; row++) {
      for (let column = 0; column < cells; column++, i++) {
        const dx = left + (column + 0.5) * SKY_PIXEL - holeX, dy = top + (row + 0.5) * SKY_PIXEL - holeY;
        const seen = Math.hypot(dx, dy);
        if (seen < shadow) { out[i] = 0; continue; } // Hidden behind the hole itself.
        let fromX = holeX + dx, fromY = holeY + dy, brightness = 1;
        if (seen < reach) {
          const from = lightCameFrom(seen);
          fromX = holeX + dx / seen * from;
          fromY = holeY + dy / seen * from;
          // Light that came round from behind the hole arrives dim; light that
          // skims the ring is focused toward us and arrives brighter.
          brightness = from < 0 ? 0.55 : 1 + 0.9 * Math.max(0, 1 - Math.abs(seen - ring) / (ring * 0.3));
        }
        // The nearest layer with a cloud at that spot is the one we see.
        let pixel = 0;
        for (let l = layers.length - 1; l >= 0 && !pixel; l--) {
          const { width, height } = layers[l].spec;
          const x = Math.floor((fromX - placed[l].left) / SKY_PIXEL), y = Math.floor((fromY - placed[l].top) / SKY_PIXEL);
          pixel = layers[l].pixels[(((y % height) + height) % height) * width + (((x % width) + width) % width)];
        }
        out[i] = pixel && brightness !== 1 ? scaleBrightness(pixel, brightness) : pixel;
      }
    }
    lensContext.putImageData(lensImage, 0, 0);
    context.clearRect(left, top, cells * SKY_PIXEL, cells * SKY_PIXEL);
    context.drawImage(lens, left, top, cells * SKY_PIXEL, cells * SKY_PIXEL);
  };
  return {
    // `still` freezes the shimmer and drift (for visitors who ask for reduced motion).
    draw(context: CanvasRenderingContext2D, width: number, height: number, cameraY: number, seconds: number, still: boolean) {
      const time = still ? 0 : seconds;
      if (paints < layers.length) {
        for (const layer of layers) layer.paint(time);
        paints = layers.length;
        paintedAt = seconds;
      } else if (!still && seconds - paintedAt >= 0.15) {
        // The shimmer: repaint one layer at a time, a few times a second.
        layers[paints++ % layers.length].paint(time);
        paintedAt = seconds;
      }
      context.imageSmoothingEnabled = false;
      const placed = [];
      for (const { spec, tile } of layers) {
        const tileWidth = spec.width * SKY_PIXEL, tileHeight = spec.height * SKY_PIXEL;
        // Drift moves a whole art pixel at a time, as hand-animated clouds would.
        const drift = Math.floor(time / spec.driftSeconds) * SKY_PIXEL;
        const left = -(((drift % tileWidth) + tileWidth) % tileWidth);
        const top = -(Math.round(cameraY * spec.parallax) % tileHeight);
        placed.push({ left, top });
        for (let y = top; y < height; y += tileHeight) {
          for (let x = left; x < width; x += tileWidth) context.drawImage(tile, x, y, tileWidth, tileHeight);
        }
      }
      if (holeOnScreen.ring > 0) bendClouds(context, placed);
    },
  };
}
