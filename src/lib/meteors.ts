// Periodic pixel-art meteors (shooting stars) and a subtle zenith aurora veil
// drawn on the Sky canvas.
//
// Both react automatically to the active CosmosTheme ("observatory", "aurora",
// or "supernova") and stay serene and still under prefers-reduced-motion.
import type { CosmosTheme } from "./cosmos-theme";

type Meteor = {
  startX: number; // Screen fraction 0..1 where the streak begins.
  startY: number; // Screen fraction 0..0.55.
  velocityX: number; // Pixels per second.
  velocityY: number;
  bornAt: number; // Seconds.
  duration: number; // Seconds the streak lasts.
  color: string;
  tailLength: number; // Pixels.
};

export type MeteorSystem = {
  meteors: Meteor[];
  nextSpawnAt: number; // Seconds.
  showerUntil: number; // Seconds; while now < showerUntil, meteors cascade rapidly.
};

const METEOR_COLORS: Record<CosmosTheme, string[]> = {
  observatory: ["#bfe6ff", "#ffd89b", "#ffb8d0", "#67d4f6"],
  aurora: ["#7ef5cc", "#67e8f9", "#c0f8ff", "#a78bfa"],
  supernova: ["#ffb88c", "#ff8da8", "#ffe29a", "#f08357"],
  eclipse: ["#fff4d6", "#f5c451", "#ffd97a", "#b8a6ff"],
};

const AURORA_BANDS: Record<CosmosTheme, { primary: string; secondary: string; strength: number }> = {
  observatory: { primary: "#67d4f6", secondary: "#9a82f5", strength: 0.065 },
  aurora: { primary: "#4ee6b8", secondary: "#67d4f6", strength: 0.135 },
  supernova: { primary: "#f08357", secondary: "#d86b9e", strength: 0.095 },
  eclipse: { primary: "#f5c451", secondary: "#7c65d6", strength: 0.095 },
};

const FIRST_SPAWN_DELAY = 2.6; // Seconds after page load.
const MIN_SPAWN_GAP = 3.6;
const MAX_SPAWN_GAP = 6.8;
const MAX_ACTIVE_METEORS = 2;
const MAX_SHOWER_METEORS = 7;

export function createMeteorSystem(): MeteorSystem {
  return {
    meteors: [],
    nextSpawnAt: FIRST_SPAWN_DELAY,
    showerUntil: -Infinity,
  };
}

export function triggerMeteorShower(system: MeteorSystem, now: number, durationSeconds = 6) {
  system.showerUntil = Math.max(system.showerUntil, now + durationSeconds);
  system.nextSpawnAt = Math.min(system.nextSpawnAt, now);
}

export function hasActiveMeteor(system: MeteorSystem, now = 0) {
  return system.meteors.length > 0 || now < system.showerUntil;
}

function spawnMeteor(now: number, theme: CosmosTheme): Meteor {
  const palette = METEOR_COLORS[theme];
  const color = palette[Math.floor(Math.random() * palette.length)];
  const headingLeft = Math.random() < 0.38;
  const speed = 460 + Math.random() * 240;
  const angle = headingLeft ? Math.PI - (0.36 + Math.random() * 0.24) : 0.36 + Math.random() * 0.24;
  return {
    startX: headingLeft ? 0.55 + Math.random() * 0.42 : 0.04 + Math.random() * 0.52,
    startY: 0.04 + Math.random() * 0.36,
    velocityX: Math.cos(angle) * speed,
    velocityY: Math.sin(angle) * speed,
    bornAt: now,
    duration: 0.65 + Math.random() * 0.4,
    color,
    tailLength: 74 + Math.random() * 52,
  };
}

// Updates active meteors and draws crisp pixel-stepped diagonal shooting stars.
export function drawMeteors(
  system: MeteorSystem,
  context: CanvasRenderingContext2D,
  width: number,
  height: number,
  now: number,
  still: boolean,
  theme: CosmosTheme,
) {
  if (still) {
    return;
  }
  const inShower = now < system.showerUntil;
  const maxAllowed = inShower ? MAX_SHOWER_METEORS : MAX_ACTIVE_METEORS;
  if (now >= system.nextSpawnAt && system.meteors.length < maxAllowed) {
    system.meteors.push(spawnMeteor(now, theme));
    if (inShower) {
      system.nextSpawnAt = now + 0.34 + Math.random() * 0.16;
    } else {
      system.nextSpawnAt = now + MIN_SPAWN_GAP + Math.random() * (MAX_SPAWN_GAP - MIN_SPAWN_GAP);
    }
  }
  if (system.meteors.length > 0 && system.meteors.some((meteor) => now - meteor.bornAt >= meteor.duration)) {
    system.meteors = system.meteors.filter((meteor) => now - meteor.bornAt < meteor.duration);
  }
  if (system.meteors.length === 0) {
    return;
  }

  context.save();
  context.globalCompositeOperation = "lighter";
  for (const meteor of system.meteors) {
    drawSingleMeteor(context, meteor, width, height, now);
  }
  context.restore();
}

function drawSingleMeteor(
  context: CanvasRenderingContext2D,
  meteor: Meteor,
  width: number,
  height: number,
  now: number,
) {
  const age = now - meteor.bornAt;
  const progress = age / meteor.duration;
  // Bright ramp-in over the first 15%, smooth fade-out over the last 35%.
  const fade = Math.min(1, progress / 0.15, (1 - progress) / 0.35);
  const headX = meteor.startX * width + meteor.velocityX * age;
  const headY = meteor.startY * height + meteor.velocityY * age;
  const speed = Math.hypot(meteor.velocityX, meteor.velocityY) || 1;
  const stepBackX = -meteor.velocityX / speed;
  const stepBackY = -meteor.velocityY / speed;
  const segments = 16;

  // Pixel-stepped glowing tail behind the head.
  context.fillStyle = meteor.color;
  for (let i = 1; i <= segments; i++) {
    const share = i / segments;
    const distance = share * meteor.tailLength * Math.min(1, progress * 3);
    const x = Math.round((headX + stepBackX * distance) / 2) * 2;
    const y = Math.round((headY + stepBackY * distance) / 2) * 2;
    const size = share < 0.35 ? 3 : 2;
    context.globalAlpha = fade * (1 - share) ** 1.6 * 0.85;
    context.fillRect(x, y, size, size);
  }

  // Crisp pixel cross-glint head.
  const snappedX = Math.round(headX / 2) * 2;
  const snappedY = Math.round(headY / 2) * 2;
  context.globalAlpha = fade * 0.9;
  context.fillStyle = meteor.color;
  context.fillRect(snappedX - 4, snappedY, 10, 2);
  context.fillRect(snappedX, snappedY - 4, 2, 10);
  context.fillStyle = "#ffffff";
  context.globalAlpha = fade;
  context.fillRect(snappedX - 1, snappedY - 1, 4, 4);
}

// Draws a slow-breathing pixel-stepped upper-sky aurora sheen across the top zenith.
// During Plus Ultra overdrive, the aurora curtains surge brighter and ripple faster.
export function drawAuroraVeil(
  context: CanvasRenderingContext2D,
  width: number,
  height: number,
  now: number,
  still: boolean,
  theme: CosmosTheme,
  overdrive = 0,
) {
  const palette = AURORA_BANDS[theme];
  const speed = 0.42 + overdrive * 0.9;
  const time = still ? 1.4 : now * speed;
  const veilHeight = Math.min(280, Math.round(height * (0.3 + overdrive * 0.08)));
  const columnWidth = 16;
  const columns = Math.ceil(width / columnWidth);
  const strength = palette.strength * (1 + overdrive * 1.45);

  context.save();
  context.globalCompositeOperation = "lighter";
  for (let i = 0; i < columns; i++) {
    const across = i / Math.max(1, columns);
    const wave = Math.sin(across * 6.5 + time) * 0.5 + Math.cos(across * 11 - time * 0.7) * 0.5;
    const curtain = Math.max(0, wave * 0.5 + 0.5);
    if (curtain < 0.25) {
      continue;
    }
    const bandHeight = Math.round((0.35 + curtain * 0.65) * veilHeight / 4) * 4;
    const topShift = Math.round((Math.sin(across * 4 - time * 0.5) * 14 + 10) / 4) * 4;
    const alpha = (curtain - 0.25) * strength;
    const x = i * columnWidth;

    // Two stepped pixel curtain strips: softer outer shroud and crisper inner ribbon.
    context.fillStyle = i % 3 === 0 ? palette.secondary : palette.primary;
    context.globalAlpha = alpha * 0.55;
    context.fillRect(x, Math.max(0, topShift), columnWidth - 4, bandHeight);
    context.globalAlpha = alpha;
    context.fillRect(x + 4, Math.max(0, topShift + 12), 4, Math.round(bandHeight * 0.55));
  }
  context.restore();
}
