// The planets are flat world maps wrapped onto a small pixel sphere that slowly
// turns, lit from the upper left. The maps in public/space are written by `npm run assets`.
import { mulberry32, tileableNoise } from "./pixel-sky";

export const planetMaps = {
  ocean: "/space/planet-ocean-map.webp",
  volcanic: "/space/planet-lava-map.webp",
  gold: "/space/planet-gold-map.webp",
  jade: "/space/planet-jade-map.webp",
  moon: "/space/moon-silver-map.webp",
};
export type PlanetKind = keyof typeof planetMaps;

type Rgb = [red: number, green: number, blue: number];
// What makes each world more than a lit ball.
const LOOKS: Record<PlanetKind, { air?: Rgb; clouds?: boolean; lavaGlows?: boolean; seaGlints?: boolean }> = {
  ocean: { air: [118, 212, 255], clouds: true, seaGlints: true },
  jade: { air: [150, 240, 182], clouds: true },
  volcanic: { air: [255, 142, 80], lavaGlows: true },
  gold: { air: [255, 222, 150] },
  moon: {},
};

export const PLANET_SIZE = 96; // The planet canvas, in pixels.
const SPHERE_RADIUS = 42; // The sphere itself; the margin around it holds the atmosphere's glow.
export const MAP_WIDTH = 384; // Every map is 384x192.
export const MAP_HEIGHT = 192;
const CLOUD_WIDTH = 192;
const CLOUD_HEIGHT = 96;
const NIGHT: Rgb = [34, 28, 47]; // Shared plum night-side colour keeps all the worlds in one palette.
const REPAINT_MS = 31; // A planet turns slowly: about 30 repaints a second is plenty.
const msPerTurn = (kind: PlanetKind) => kind === "volcanic" ? 46000 : 60000;
const startingTurn = (kind: PlanetKind) => kind === "volcanic" ? 0.35 : 0.08;

// Everything about the sphere that never changes, worked out once per kind so
// that repainting needs no trigonometry. For every canvas pixel inside the sphere:
//   u, v    which point of the map it shows (0 to 1 each way)
//   light   how brightly the sun lights it, in seven dithered steps
//   rim     how much atmosphere colour to mix in near the sunlit edge
//   glint   how strongly water there mirrors the sun
// `glow` holds the pixels just outside the sphere, where the atmosphere shines.
function measureSphere(kind: PlanetKind) {
  const moon = kind === "moon";
  const centre = PLANET_SIZE / 2;
  const pixels = [];
  const glow = [];
  for (let y = 0; y < PLANET_SIZE; y++) {
    for (let x = 0; x < PLANET_SIZE; x++) {
      const nx = (x + 0.5 - centre) / SPHERE_RADIUS;
      const ny = (y + 0.5 - centre) / SPHERE_RADIUS;
      const distance = Math.hypot(nx, ny);
      const checker = (x + y) % 2;
      const offset = (y * PLANET_SIZE + x) * 4;
      const facingSun = -(0.6 * nx + 0.38 * ny) / (distance || 1);
      if (distance > 1) {
        // Brightest on the sunlit side, fading out over a few pixels.
        const strength = (1.14 - distance) / 0.14 * (0.3 + 0.7 * Math.max(0, facingSun * 0.8 + 0.2));
        const alpha = Math.round(Math.max(0, Math.min(3, strength * 3 + checker * 0.6 - 0.3))) * 62;
        if (alpha > 0) glow.push({ offset, alpha });
        continue;
      }
      const z = Math.sqrt(1 - distance * distance);
      const diffuse = -0.6 * nx - 0.38 * ny + (moon ? 0.6 : 0.7) * z;
      const edge = Math.max(0, (distance - 0.78) / 0.22);
      pixels.push({
        offset,
        u: Math.atan2(nx, z) / (Math.PI * 2) + 0.5,
        v: Math.asin(ny) / Math.PI + 0.5,
        light: Math.max(moon ? 0.24 : 0.08, Math.min(1, Math.round((diffuse + checker * 0.055) * 7) / 7)),
        rim: Math.round(edge * Math.max(0, facingSun + 0.35) * 3 + checker * 0.4) / 3 * 0.55,
        // The sun's mirror image sits up and to the left of centre.
        glint: Math.round(Math.max(0, 1 - Math.hypot(nx + 0.36, ny + 0.23) / 0.2) * 2 + checker * 0.3) / 2,
      });
    }
  }
  return { pixels, glow };
}
type Sphere = ReturnType<typeof measureSphere>;
const spheres = new Map<PlanetKind, Sphere>();

// Streaky clouds as a small wrap-around map: 0 clear, 1 thin, 2 thick.
// More bumps down than across makes the shapes long and thin, like weather bands.
function paintClouds(seed: number) {
  const random = mulberry32(seed);
  const shapes = [tileableNoise(random, 4, 7), tileableNoise(random, 9, 15), tileableNoise(random, 20, 30)];
  const clouds = new Uint8Array(CLOUD_WIDTH * CLOUD_HEIGHT);
  for (let y = 0; y < CLOUD_HEIGHT; y++) {
    for (let x = 0; x < CLOUD_WIDTH; x++) {
      const u = x / CLOUD_WIDTH, v = y / CLOUD_HEIGHT;
      const amount = shapes[0](u, v) * 0.55 + shapes[1](u, v) * 0.3 + shapes[2](u, v) * 0.15 + ((x + y) % 2) * 0.025;
      clouds[y * CLOUD_WIDTH + x] = amount > 0.66 ? 2 : amount > 0.62 ? 1 : 0;
    }
  }
  return clouds;
}

// `turn` counts rotations: 0.25 is a quarter of the way round.
function paintPlanet(output: Uint8ClampedArray, map: Uint8ClampedArray, sphere: Sphere, kind: PlanetKind, clouds: Uint8Array | null, turn: number) {
  const { air, lavaGlows, seaGlints } = LOOKS[kind];
  const longitude = ((turn % 1) + 1) % 1;
  const cloudLongitude = ((turn * 1.7 % 1) + 1) % 1; // Clouds outrun the ground.
  for (const { offset, u, v, light, rim, glint } of sphere.pixels) {
    let x = Math.floor((u + longitude) * MAP_WIDTH);
    if (x >= MAP_WIDTH) x -= MAP_WIDTH;
    const y = Math.min(MAP_HEIGHT - 1, Math.floor(v * MAP_HEIGHT));
    const source = (y * MAP_WIDTH + x) * 4;
    let red = map[source], green = map[source + 1], blue = map[source + 2];
    const water = blue > red * 1.25 && blue > green;
    let lit = light;
    if (clouds) {
      const cloudX = Math.floor((u + cloudLongitude) * CLOUD_WIDTH) % CLOUD_WIDTH;
      const cloudY = Math.min(CLOUD_HEIGHT - 1, Math.floor(v * CLOUD_HEIGHT));
      const cover = clouds[cloudY * CLOUD_WIDTH + cloudX];
      if (cover) {
        const white = cover === 2 ? 250 : 232;
        red = white; green = white; blue = Math.min(255, white + 8);
      } else if (clouds[Math.max(0, cloudY - 2) * CLOUD_WIDTH + (cloudX + CLOUD_WIDTH - 3) % CLOUD_WIDTH]) {
        // A cloud up and to the left of here casts its shadow on the ground.
        red *= 0.7; green *= 0.7; blue *= 0.74;
      }
    }
    // Lava is its own light: it stays bright after sunset.
    if (lavaGlows && red > 185 && red > blue * 2.2) lit = Math.max(lit, 0.82);
    red = red * lit + NIGHT[0] * (1 - lit);
    green = green * lit + NIGHT[1] * (1 - lit);
    blue = blue * lit + NIGHT[2] * (1 - lit);
    if (air && rim > 0) {
      red += (air[0] - red) * rim;
      green += (air[1] - green) * rim;
      blue += (air[2] - blue) * rim;
    }
    if (seaGlints && water && glint > 0) {
      red += 150 * glint; green += 150 * glint; blue += 120 * glint;
    }
    output[offset] = red;
    output[offset + 1] = green;
    output[offset + 2] = blue;
    output[offset + 3] = 255;
  }
}

// Returns a function to call on every animation frame with the milliseconds
// since the last one. It turns the planet and repaints its canvas when due.
// `map` is the planet's world map as raw RGBA pixels.
export function createPlanetPainter(
  context: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  kind: PlanetKind,
  map: Uint8ClampedArray,
) {
  let sphere = spheres.get(kind);
  if (!sphere) spheres.set(kind, sphere = measureSphere(kind));
  const look = LOOKS[kind];
  const clouds = look.clouds ? paintClouds(kind.length * 31) : null;
  const image = context.createImageData(PLANET_SIZE, PLANET_SIZE);
  // The glow around the sphere never changes, so it is painted here, once.
  if (look.air) {
    for (const { offset, alpha } of sphere.glow) image.data.set([...look.air, alpha], offset);
  }
  let turn = startingTurn(kind);
  let sinceRepaint = Infinity; // The first call always paints.
  return (elapsedMs: number) => {
    turn += elapsedMs / msPerTurn(kind);
    sinceRepaint += elapsedMs;
    if (sinceRepaint < REPAINT_MS) return;
    sinceRepaint = 0;
    paintPlanet(image.data, map, sphere, kind, clouds, turn);
    context.putImageData(image, 0, 0);
  };
}

// ---- Rings (the gold gas giant) ----

export const RING_WIDTH = 184; // The ring canvases, in the same pixel size as the planet's.
export const RING_HEIGHT = 96;

// Paints one half of the rings: "back" is the far half, shown behind the planet,
// and "front" the near half, shown in front of it. Two canvases, one above and
// one below the globe, are what make the planet look threaded through its rings.
export function paintRings(pixels: Uint8ClampedArray, half: "front" | "back") {
  const colors: Rgb[] = [[122, 92, 62], [176, 134, 78], [222, 180, 104], [247, 222, 158]];
  const tilt = -0.28; // Radians: the rings rise to the right.
  const cos = Math.cos(tilt), sin = Math.sin(tilt);
  for (let y = 0; y < RING_HEIGHT; y++) {
    for (let x = 0; x < RING_WIDTH; x++) {
      const px = x + 0.5 - RING_WIDTH / 2, py = y + 0.5 - RING_HEIGHT / 2;
      // Turn into the rings' own frame, then stretch their flattened circle back to round.
      const along = px * cos + py * sin, across = -px * sin + py * cos;
      if ((across >= 0) !== (half === "front")) continue;
      const radius = Math.hypot(along / 88, across / 21); // 1 at the outer edge.
      const checker = (x + y) % 2;
      // Bands from the inside out, with a dark gap between the two main rings.
      let color: Rgb | null = null;
      if (radius > 0.58 && radius < 0.66) color = checker ? colors[0] : null;
      else if (radius >= 0.66 && radius < 0.8) color = colors[radius < 0.72 ? 1 : checker ? 2 : 3];
      else if (radius >= 0.84 && radius < 0.95) color = colors[checker ? 2 : 1];
      else if (radius >= 0.95 && radius < 1) color = checker ? colors[0] : null;
      if (!color) continue;
      // The planet's shadow falls down and to the right across the far half.
      const downSun = px * 0.845 + py * 0.535, offAxis = Math.abs(-px * 0.535 + py * 0.845);
      const shaded = half === "back" && downSun > 0 && offAxis < SPHERE_RADIUS;
      const offset = (y * RING_WIDTH + x) * 4;
      pixels[offset] = shaded ? color[0] * 0.3 : color[0];
      pixels[offset + 1] = shaded ? color[1] * 0.3 : color[1];
      pixels[offset + 2] = shaded ? color[2] * 0.35 : color[2];
      pixels[offset + 3] = 255;
    }
  }
}
