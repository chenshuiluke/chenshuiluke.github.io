// Click-to-ripple gravitational shockwaves, Hold-to-Charge Singularity Nova
// reticles, and triple-ring Super Nova bursts drawn on the SpaceSimulation canvas.
import type { CosmosTheme } from "./cosmos-theme";

export type Shockwave = {
  x: number; // Page coordinates.
  y: number;
  age: number; // Seconds since emitted.
  duration: number;
  maxRadius: number; // Pixels.
  primary: string;
  secondary: string;
  tertiary: string;
  isNova: boolean;
};

export type ChargeState = {
  x: number; // Page coordinates.
  y: number;
  heldSeconds: number;
  lastPullSparkAt: number;
};

type ShockwavePalette = { primary: string; secondary: string; tertiary: string };

const SHOCKWAVE_COLORS: Record<CosmosTheme, ShockwavePalette> = {
  observatory: { primary: "#67d4f6", secondary: "#f08357", tertiary: "#ffe5aa" },
  aurora: { primary: "#5eead4", secondary: "#a78bfa", tertiary: "#e6fff8" },
  supernova: { primary: "#ffab82", secondary: "#f472b6", tertiary: "#fff0b8" },
  eclipse: { primary: "#f5c451", secondary: "#9a82f5", tertiary: "#fff4d6" },
};

export const NOVA_HOLD_SECONDS = 0.32;
const SHOCKWAVE_DURATION = 0.85;
const SHOCKWAVE_RADIUS = 152;
const NOVA_DURATION = 1.15;
const NOVA_RADIUS = 268;
const MAX_SHOCKWAVES = 8;

export function shockwaveSparkColor(theme: CosmosTheme) {
  return SHOCKWAVE_COLORS[theme].primary;
}

export function novaAccentColor(theme: CosmosTheme) {
  return SHOCKWAVE_COLORS[theme].tertiary;
}

export function createShockwave(x: number, y: number, theme: CosmosTheme): Shockwave {
  const palette = SHOCKWAVE_COLORS[theme];
  return {
    x,
    y,
    age: 0,
    duration: SHOCKWAVE_DURATION,
    maxRadius: SHOCKWAVE_RADIUS,
    primary: palette.primary,
    secondary: palette.secondary,
    tertiary: palette.tertiary,
    isNova: false,
  };
}

export function createNovaShockwave(x: number, y: number, theme: CosmosTheme): Shockwave {
  const palette = SHOCKWAVE_COLORS[theme];
  return {
    x,
    y,
    age: 0,
    duration: NOVA_DURATION,
    maxRadius: NOVA_RADIUS,
    primary: palette.primary,
    secondary: palette.secondary,
    tertiary: palette.tertiary,
    isNova: true,
  };
}

export function addShockwave(list: Shockwave[], wave: Shockwave) {
  if (list.length >= MAX_SHOCKWAVES) {
    list.shift();
  }
  list.push(wave);
}

export function moveShockwaves(list: Shockwave[], seconds: number) {
  if (list.length === 0) {
    return list;
  }
  const active: Shockwave[] = [];
  for (const wave of list) {
    wave.age += seconds;
    if (wave.age < wave.duration) {
      active.push(wave);
    }
  }
  return active;
}

// Draws every active gravitational shockwave in crisp 2px-snapped pixel art.
export function drawShockwaves(context: CanvasRenderingContext2D, list: Shockwave[]) {
  if (list.length === 0) {
    return;
  }
  context.save();
  context.globalCompositeOperation = "lighter";
  for (const wave of list) {
    drawSingleShockwave(context, wave);
  }
  context.restore();
}

function drawRingDots(
  context: CanvasRenderingContext2D,
  centerX: number,
  centerY: number,
  radius: number,
  dots: number,
  dotSize: number,
  spin: number,
  alpha: number,
) {
  const half = Math.floor(dotSize / 2);
  for (let i = 0; i < dots; i++) {
    const angle = (i / dots) * Math.PI * 2 + spin;
    const x = Math.round((centerX + Math.cos(angle) * radius) / 2) * 2;
    const y = Math.round((centerY + Math.sin(angle) * radius) / 2) * 2;
    context.globalAlpha = alpha * (i % 2 === 0 ? 1 : 0.6);
    context.fillRect(x - half, y - half, dotSize, dotSize);
  }
}

function drawSingleShockwave(context: CanvasRenderingContext2D, wave: Shockwave) {
  const t = wave.age / wave.duration;
  const eased = 1 - (1 - t) ** 3;
  const radius = 10 + eased * wave.maxRadius;
  const fade = (1 - t) ** 1.35;

  // Outer pixel-stepped gravity ring.
  context.fillStyle = wave.primary;
  drawRingDots(context, wave.x, wave.y, radius, wave.isNova ? 60 : 44, t < 0.35 ? 4 : 3, t * 0.45, fade * 0.92);

  // Trailing chromatic second ring.
  if (radius > 24) {
    context.fillStyle = wave.secondary;
    drawRingDots(context, wave.x, wave.y, radius * 0.72, wave.isNova ? 40 : 28, wave.isNova ? 3 : 2, -t * 0.65, fade * 0.72);
  }

  // Super Nova third incandescent inner ring.
  if (wave.isNova && radius > 40) {
    context.fillStyle = wave.tertiary;
    drawRingDots(context, wave.x, wave.y, radius * 0.46, 24, 3, t * 1.1, fade * 0.85);
  }

  // Brief crisp pixel star flash at the epicenter.
  const flashLimit = wave.isNova ? 0.38 : 0.28;
  if (t < flashLimit) {
    const flash = 1 - t / flashLimit;
    const span = Math.round(((wave.isNova ? 24 : 14) + t * (wave.isNova ? 48 : 24)) / 2) * 2;
    const centerX = Math.round(wave.x / 2) * 2;
    const centerY = Math.round(wave.y / 2) * 2;
    context.globalAlpha = flash;
    context.fillStyle = "#ffffff";
    context.fillRect(centerX - span / 2, centerY - 1, span, 2);
    context.fillRect(centerX - 1, centerY - span / 2, 2, span);
    context.fillRect(centerX - 3, centerY - 3, 6, 6);
  }
}

// Draws the Hold-to-Charge Singularity Nova reticle while the user holds empty space.
export function drawChargeReticle(
  context: CanvasRenderingContext2D,
  charge: ChargeState,
  now: number,
  theme: CosmosTheme,
) {
  if (charge.heldSeconds < 0.1) {
    return;
  }
  const palette = SHOCKWAVE_COLORS[theme];
  const progress = Math.min(1, (charge.heldSeconds - 0.1) / 0.85);
  const primed = charge.heldSeconds >= NOVA_HOLD_SECONDS;
  const centerX = Math.round(charge.x / 2) * 2;
  const centerY = Math.round(charge.y / 2) * 2;
  const pulse = Math.sin(now * 16) * 2;
  const ringRadius = Math.round(18 + progress * 24 + pulse);
  const bracketGap = Math.round(36 - progress * 14);

  context.save();
  context.globalCompositeOperation = "lighter";
  context.fillStyle = primed ? palette.tertiary : palette.primary;
  drawRingDots(context, centerX, centerY, ringRadius, 24, primed ? 3 : 2, now * 2.4, 0.55 + progress * 0.45);

  // Four tightening architectural pixel corner brackets.
  context.fillStyle = primed ? palette.secondary : palette.primary;
  context.globalAlpha = 0.6 + progress * 0.4;
  const corners: [number, number][] = [[-1, -1], [1, -1], [-1, 1], [1, 1]];
  for (const [signX, signY] of corners) {
    const cornerX = centerX + signX * bracketGap;
    const cornerY = centerY + signY * bracketGap;
    context.fillRect(signX < 0 ? cornerX : cornerX - 8, cornerY - 1, 8, 2);
    context.fillRect(cornerX - 1, signY < 0 ? cornerY : cornerY - 8, 2, 8);
  }

  // Glowing singularity core that blooms bright white once Nova-primed.
  const coreSize = primed ? 8 : 4;
  context.fillStyle = primed ? "#ffffff" : palette.tertiary;
  context.globalAlpha = 0.7 + progress * 0.3;
  context.fillRect(centerX - coreSize / 2, centerY - coreSize / 2, coreSize, coreSize);
  context.restore();
}
