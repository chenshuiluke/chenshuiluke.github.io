import type { GravityBody } from "./gravity";
import { DITHER } from "./pixel-sky";

// A comet is a fireball: a white-hot core in a coloured glow, trailing embers.
// This file knows how one flies and how to draw it; SpaceSimulation moves it.

// Where the fireball was at a moment of its flight. Its fire is born from these.
type TrailSample = { x: number; y: number; angle: number; time: number };
export type CometFlight = {
  body: GravityBody;
  trail: TrailSample[]; // The last 1.4 seconds of head positions, oldest first.
  age: number; // Seconds since launch.
  duration: number; // Infinity while flying; set to `age` when the comet escapes or is swallowed.
  hue: number; // The comet's colour, in degrees round the colour wheel.
};

// Ember, amber, emerald, ice, violet, rose.
const COMET_HUES = [18, 38, 150, 192, 265, 325];

// CSS-style hue/saturation/lightness to red/green/blue, 0-255 each.
function hslToRgb(hue: number, saturation: number, lightness: number) {
  const chroma = saturation * Math.min(lightness, 1 - lightness);
  const channel = (n: number) => {
    const k = (n + hue / 30) % 12;
    return Math.round(255 * (lightness - chroma * Math.max(-1, Math.min(k - 3, 9 - k, 1))));
  };
  return [channel(0), channel(8), channel(4)];
}

export function createCometFlight(
  width: number,
  height: number,
  random = Math.random,
  scroll = 0,
  planets: GravityBody[] = [],
): CometFlight {
  const edge = Math.floor(random() * 4);
  const position = 0.1 + random() * 0.8;
  const x = edge === 1 ? width + 48 : edge === 3 ? -48 : width * position;
  const y = scroll + (edge === 0 ? -48 : edge === 2 ? height + 48 : height * position);
  const nearby = planets.filter((p) => p.mass > 30 && p.x > 0 && p.x < width && p.y > scroll && p.y < scroll + height);
  const target = nearby.length ? nearby[Math.floor(random() * nearby.length)] : null;
  // Aim the initial velocity near a planet; gravity alone determines the subsequent arc.
  const dx = (target ? target.x + (random() - 0.5) * 180 : width * (0.15 + random() * 0.7)) - x;
  const dy = (target ? target.y + (random() - 0.5) * 180 : scroll + height * (0.15 + random() * 0.7)) - y;
  const speed = 90 + random() * 60;
  const length = Math.hypot(dx, dy);
  const body = { x, y, vx: dx / length * speed, vy: dy / length * speed, mass: 0.15 };
  return {
    body,
    trail: [{ x, y, angle: Math.atan2(dy, dx) * 180 / Math.PI, time: 0 }],
    age: 0,
    duration: Infinity,
    hue: COMET_HUES[Math.floor(random() * COMET_HUES.length)],
  };
}

export function recordCometTrail(flight: CometFlight) {
  const { x, y, vx, vy } = flight.body;
  flight.trail.push({ x, y, angle: Math.atan2(vy, vx) * 180 / Math.PI, time: flight.age });
  while (flight.trail.length > 2 && flight.trail[1].time < flight.age - 1.4)
    flight.trail.shift();
}

// The fireball's position at `time`, read from the recorded trail.
function sampleCometFlight(flight: CometFlight, time: number) {
  const samples = flight.trail;
  // Samples are one physics step apart, so the right one is a direct lookup, not a search.
  const step = samples.length > 1 ? samples[1].time - samples[0].time : 1;
  const index = Math.max(0, Math.min(samples.length - 1, Math.floor((time - samples[0].time) / step)));
  const a = samples[index], b = samples[Math.min(index + 1, samples.length - 1)];
  const t = a === b ? 0 : Math.max(0, Math.min(1, (time - a.time) / (b.time - a.time)));
  const angle = ((b.angle - a.angle + 540) % 360) - 180;
  return {
    x: a.x + (b.x - a.x) * t,
    y: a.y + (b.y - a.y) * t,
    angle: a.angle + angle * t,
  };
}

// Repeatable "random" number from 0 to 1 for a given n, so an ember always looks the same.
const hash = (n: number) => {
  const value = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return value - Math.floor(value);
};

const EMBERS_PER_SECOND = 240;
const MAX_EMBER_LIFE = 1.3; // Seconds.

// Each ember is born at a past head position and then flies straight: its
// velocity never follows the comet's later turns. A few are long-lived sparks.
function birthEmber(flight: CometFlight, serial: number) {
  const birth = serial / EMBERS_PER_SECOND;
  const seed = serial + flight.hue * 13;
  const spark = hash(seed + 2) > 0.78;
  const life = spark ? 0.65 + hash(seed + 1) * 0.65 : 0.22 + hash(seed + 1) * 0.55;
  const pose = sampleCometFlight(flight, birth);
  const angle = pose.angle * Math.PI / 180;
  const cos = Math.cos(angle), sin = Math.sin(angle);
  const lateral = (hash(seed + 3) - 0.5) * (spark ? 110 : 55);
  const backward = 20 + hash(seed + 4) * 55;
  const spread = (hash(seed + 5) - 0.5) * 20;
  return {
    birth, spark, life, x: pose.x, y: pose.y,
    offsetX: -cos * 8 - sin * spread, offsetY: -sin * 8 + cos * spread,
    vx: -cos * backward - sin * lateral, vy: -sin * backward + cos * lateral,
    size: 8 + hash(seed + 6) * 10,
  };
}
type Ember = ReturnType<typeof birthEmber>;

// The embers each flight currently has alight. `latest` is the newest ember number born so far.
const emberCaches = new WeakMap<CometFlight, { latest: number; time: number; embers: Ember[] }>();

// Give birth to the embers due since the last call and drop the ones that have burnt out.
function liveEmbers(flight: CometFlight, seconds: number) {
  const latest = Math.floor(seconds * EMBERS_PER_SECOND);
  let cache = emberCaches.get(flight);
  if (!cache || seconds < cache.time) {
    cache = { latest: -1, time: seconds, embers: [] };
    emberCaches.set(flight, cache);
  }
  // After a long gap, embers that would already have burnt out are never born.
  const oldestWorthBirthing = latest - Math.ceil(MAX_EMBER_LIFE * EMBERS_PER_SECOND);
  for (let serial = Math.max(0, oldestWorthBirthing, cache.latest + 1); serial <= latest; serial++) {
    if (serial / EMBERS_PER_SECOND <= flight.duration) cache.embers.push(birthEmber(flight, serial));
  }
  cache.latest = latest;
  cache.time = seconds;
  let alive = 0;
  for (const ember of cache.embers) {
    const age = seconds - ember.birth;
    if (age >= 0 && age < ember.life) cache.embers[alive++] = ember;
  }
  cache.embers.length = alive;
  return cache.embers;
}

// 256 ready-made colours per hue, coolest to hottest: 0-127 for flame, 128-255 for sparks.
// Opacity is part of the colour, so drawing an ember is one plain rectangle.
const palettes = new Map<number, string[]>();
function emberPalette(hue: number) {
  let palette = palettes.get(hue);
  if (!palette) {
    palette = Array.from({ length: 256 }, (_, i) => {
      const heat = (i % 128) / 127;
      const alpha = i < 128 ? heat * .65 : heat ** 1.4;
      const steppedHeat = Math.floor(heat * 63) / 63;
      return `hsl(${hue + steppedHeat * 35} 100% ${42 + steppedHeat ** 3 * 48}% / ${alpha})`;
    });
    palettes.set(hue, palette);
  }
  return palette;
}

type Viewport = { top: number; bottom: number; left: number; right: number };

// The fireball itself, as two small dithered pictures per colour that are
// swapped several times a second to make it flicker. From the outside in:
// faint glow, the comet's colour, then a white-hot core.
const FIREBALL_SIZE = 32; // Art pixels. Each is drawn 4 screen pixels wide.
const fireballs = new Map<number, HTMLCanvasElement[]>();
function fireballSprites(hue: number) {
  let sprites = fireballs.get(hue);
  if (sprites) return sprites;
  const colors = [
    [...hslToRgb(hue, 0.9, 0.55), 44],
    [...hslToRgb(hue, 0.95, 0.58), 100],
    [...hslToRgb(hue, 1, 0.62), 176],
    [...hslToRgb(hue, 1, 0.72), 255],
    [...hslToRgb((hue + 15) % 360, 1, 0.86), 255],
    [...hslToRgb(hue, 1, 0.96), 255],
  ];
  sprites = [1, 0.9].map((swell, frame) => {
    const sprite = document.createElement("canvas");
    sprite.width = sprite.height = FIREBALL_SIZE;
    const context = sprite.getContext("2d")!;
    const image = context.createImageData(FIREBALL_SIZE, FIREBALL_SIZE);
    for (let y = 0; y < FIREBALL_SIZE; y++) {
      for (let x = 0; x < FIREBALL_SIZE; x++) {
        const distance = Math.hypot(x + 0.5 - FIREBALL_SIZE / 2, y + 0.5 - FIREBALL_SIZE / 2) / (FIREBALL_SIZE / 2 * swell);
        // The second picture shifts the dither pattern, so the edges shimmer.
        const dither = DITHER[((y + frame * 2) & 3) * 4 + ((x + frame) & 3)];
        const level = Math.floor(Math.max(0, 1 - distance) ** 1.25 * 6.6 + dither);
        if (level > 0) image.data.set(colors[Math.min(colors.length, level) - 1], (y * FIREBALL_SIZE + x) * 4);
      }
    }
    context.putImageData(image, 0, 0);
    return sprite;
  });
  fireballs.set(hue, sprites);
  return sprites;
}

// Draws the fireball and a thin bright streak straight behind it. `scale` is
// 1 at full size. Near the black hole, `tide` (from tidalShape) stretches it
// toward the hole.
export function drawFireball(
  context: CanvasRenderingContext2D,
  flight: CometFlight,
  scale: number,
  tide: { amount: number; angle: number; stretch: number; squeeze: number },
) {
  const { trail, body, hue } = flight;
  context.save();
  context.imageSmoothingEnabled = false;
  context.globalCompositeOperation = "lighter";
  // Every third recorded position, newest first: about half a second of path.
  const dot = Math.max(2, Math.round(4 * scale));
  for (let i = trail.length - 1, step = 0; i >= 0 && step < 22; i -= 3, step++) {
    const fade = 1 - step / 22;
    context.globalAlpha = fade * 0.8;
    context.fillStyle = `hsl(${hue} 100% ${60 + fade * 35}%)`;
    context.fillRect(Math.round(trail[i].x - dot / 2), Math.round(trail[i].y - dot / 2), dot, dot);
  }
  context.globalAlpha = 1;
  context.globalCompositeOperation = "source-over";
  const size = Math.round(FIREBALL_SIZE * 4 * scale);
  context.translate(Math.round(body.x), Math.round(body.y));
  if (tide.amount > 0.1) {
    context.rotate(tide.angle * Math.PI / 180);
    context.scale(tide.stretch, tide.squeeze);
  }
  context.drawImage(fireballSprites(hue)[Math.floor(flight.age * 9) % 2], -size / 2, -size / 2, size, size);
  context.restore();
}

// Draw the comet's trail of embers as it is `seconds` into the flight. `scale` is 1 at full size.
export function drawCometFire(context: CanvasRenderingContext2D, flight: CometFlight, seconds: number, scale: number, viewport: Viewport) {
  // Off-screen comets keep flying, but their fire isn't drawn.
  const nearScreen = (p: { x: number; y: number }) =>
    p.x > viewport.left - 200 && p.x < viewport.right + 200 && p.y > viewport.top - 200 && p.y < viewport.bottom + 200;
  if (!flight.trail.some(nearScreen)) return;
  const palette = emberPalette(flight.hue);
  context.globalAlpha = 1;
  context.globalCompositeOperation = "lighter";
  for (const ember of liveEmbers(flight, seconds)) {
    const age = seconds - ember.birth;
    const heat = 1 - age / ember.life;
    const x = ember.x + (ember.offsetX + ember.vx * age) * scale;
    const y = ember.y + (ember.offsetY + ember.vy * age) * scale;
    // Flames shrink as they cool; sparks stay small.
    const size = Math.max(1, Math.round(ember.spark ? 2 * scale : ember.size * heat * scale));
    if (x < viewport.left - size || x > viewport.right + size || y < viewport.top - size || y > viewport.bottom + size) continue;
    context.fillStyle = palette[(ember.spark ? 128 : 0) + Math.min(127, Math.floor(heat * 127))];
    context.fillRect(Math.round(x - size / 2), Math.round(y - size / 2), size, size);
  }
  context.globalCompositeOperation = "source-over";
}
