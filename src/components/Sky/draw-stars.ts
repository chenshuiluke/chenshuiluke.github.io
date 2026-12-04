// Draws the sky's star layers: scrolling depth stars, pinned dots, sparkles,
// observatory beacon stars, and constellation vertex stars.
//
// Every star near the black hole bends around it via bendStar (src/lib/black-hole.ts).
import { bendStar } from "@/lib/black-hole";
import { CONSTELLATION_PICTURE, constellationStars } from "@/lib/constellations";
import { PHONE_WIDTH } from "@/lib/screen";
import {
  BRIGHT_STARS, CONSTELLATION_WIDTH_ON_PHONES, DOTS, OFF_SCREEN_MARGIN, SCROLLING_LAYERS, SPARKLES, STAR_FIELD_HEIGHT,
  type Twinkle,
} from "./stars";

export type StarDrawSurface = {
  canvas: HTMLCanvasElement;
  context: CanvasRenderingContext2D;
  starColors: [string, string, string, string];
  constellationColor: string;
  cameraY: number;
  pageHeight: number;
  heroHeight: number;
  overdrive: number; // 0..1 intensity during Plus Ultra hyper-drive warp streaks.
};

// Reads star and constellation colour tokens from globals.css for the active theme.
export function readSkyTokens(canvas: HTMLCanvasElement) {
  const computed = getComputedStyle(canvas);
  const pick = (name: string, fallback: string) => computed.getPropertyValue(name).trim() || fallback;
  return {
    starColors: [
      pick("--star", "#f3ede0"),
      pick("--star-cool", "#bfe6ff"),
      pick("--star-warm", "#ffd89b"),
      pick("--star-rose", "#ffb8d0"),
    ] as [string, string, string, string],
    constellationColor: pick("--constellation-line", "#9cc6f8"),
  };
}

function twinkleAt(now: number, delay: number, twinkleSeconds: number) {
  const secondsTwinkling = Math.max(0, now - delay);
  return (1 - Math.cos(secondsTwinkling / twinkleSeconds * Math.PI)) / 2;
}

function twinkleBrightness(now: number, star: Twinkle, twinkleSeconds: number) {
  return twinkleAt(now, star.delay, twinkleSeconds);
}

function drawPlus(context: CanvasRenderingContext2D, x: number, y: number, thickness: number, length: number) {
  context.fillRect(x - thickness / 2, y - length / 2, thickness, length);
  context.fillRect(x - length / 2, y - thickness / 2, length, thickness);
}

function isOffScreen(sky: StarDrawSurface, y: number) {
  return y < -OFF_SCREEN_MARGIN || y > sky.canvas.height + OFF_SCREEN_MARGIN;
}

function drawWarpStreak(
  context: CanvasRenderingContext2D,
  x: number,
  y: number,
  centerX: number,
  centerY: number,
  size: number,
  alpha: number,
  overdrive: number,
) {
  const fromCenterX = x - centerX;
  const fromCenterY = y - centerY;
  const distance = Math.hypot(fromCenterX, fromCenterY);
  if (distance < 24) {
    return;
  }
  const dirX = fromCenterX / distance;
  const dirY = fromCenterY / distance;
  const steps = Math.min(7, Math.max(2, Math.round((distance / 110) * overdrive * 5)));
  const spacing = Math.max(3, size + 2);
  for (let step = 1; step <= steps; step++) {
    const fade = (1 - step / (steps + 1)) * alpha * 0.72 * overdrive;
    context.globalAlpha = fade;
    context.fillRect(Math.round(x - dirX * step * spacing), Math.round(y - dirY * step * spacing), size, size);
  }
  context.globalAlpha = alpha;
}

export function drawScrollingStars(sky: StarDrawSurface, now: number, still: boolean) {
  const { context, canvas } = sky;
  const centerX = canvas.width / 2;
  const centerY = canvas.height / 2;
  for (const layer of SCROLLING_LAYERS) {
    let heldBack = Math.min(sky.cameraY, STAR_FIELD_HEIGHT) * layer.holdsBack;
    if (still) {
      heldBack = 0;
    }
    const scrolled = sky.cameraY - heldBack;
    for (const star of layer.stars) {
      const trueY = star.down - scrolled;
      if (isOffScreen(sky, trueY)) {
        continue;
      }
      const bent = bendStar(star.across * canvas.width, trueY);
      const x = Math.round(bent.x);
      const y = Math.round(bent.y);
      const brightness = twinkleBrightness(now, star, star.twinkleSeconds);
      const size = Math.max(1, Math.round(star.size * (0.8 + brightness * 0.25)));
      const alpha = layer.brightness * (0.25 + brightness * 0.7);
      context.fillStyle = sky.starColors[star.tint];
      context.globalAlpha = alpha;
      context.fillRect(x, y, size, size);

      if (sky.overdrive > 0.02 && !still) {
        drawWarpStreak(context, x, y, centerX, centerY, size, alpha, sky.overdrive);
      } else if (size >= 3 && brightness > 0.78 && bent.stretch < 1.15) {
        context.globalAlpha = alpha * 0.42;
        drawPlus(context, x + Math.floor(size / 2), y + Math.floor(size / 2), 1, size + 4);
        context.globalAlpha = alpha;
      }
      const extraSquares = Math.min(4, Math.floor((bent.stretch - 1) * 5));
      for (let step = 1; step <= extraSquares; step++) {
        const shiftX = bent.aroundX * step * size;
        const shiftY = bent.aroundY * step * size;
        context.fillRect(Math.round(x + shiftX), Math.round(y + shiftY), size, size);
        context.fillRect(Math.round(x - shiftX), Math.round(y - shiftY), size, size);
      }
      if (bent.ghostBrightness > 0) {
        context.globalAlpha = alpha * bent.ghostBrightness;
        context.fillRect(Math.round(bent.ghostX), Math.round(bent.ghostY), size, size);
      }
    }
  }
}

export function drawDots(sky: StarDrawSurface, now: number) {
  const { context, canvas } = sky;
  for (const dot of DOTS) {
    const trueY = dot.down * sky.pageHeight - sky.cameraY;
    if (isOffScreen(sky, trueY)) {
      continue;
    }
    const bent = bendStar(dot.across * canvas.width, trueY);
    const brightness = twinkleBrightness(now, dot, dot.twinkleSeconds / 2);
    const size = brightness > 0.5 ? dot.size : dot.size / 2;
    context.fillStyle = sky.starColors[dot.tint];
    context.globalAlpha = brightness;
    context.fillRect(Math.round(bent.x) - size / 2, Math.round(bent.y) - size / 2, size, size);
  }
}

export function drawSparkles(sky: StarDrawSurface, now: number) {
  const { context, canvas } = sky;
  for (const sparkle of SPARKLES) {
    const trueY = sparkle.down * sky.pageHeight - sky.cameraY;
    if (isOffScreen(sky, trueY)) {
      continue;
    }
    const bent = bendStar(sparkle.across * canvas.width, trueY);
    const x = Math.round(bent.x);
    const y = Math.round(bent.y);
    const brightness = twinkleBrightness(now, sparkle, sparkle.twinkleSeconds / 2);
    context.fillStyle = sky.starColors[sparkle.tint];
    context.globalAlpha = 0.3 + brightness * 0.7;
    if (brightness < 0.3) {
      context.fillRect(x - 1, y - 1, 2, 2);
    } else if (brightness < 0.65) {
      drawPlus(context, x, y, 2, sparkle.isBig ? 10 : 6);
    } else if (sparkle.isBig) {
      drawPlus(context, x, y, 4, 20);
      context.fillRect(x - 4, y - 4, 8, 8);
    } else {
      drawPlus(context, x, y, 2, 12);
    }
  }
}

export function drawBrightStars(sky: StarDrawSurface, now: number) {
  const { context, canvas } = sky;
  for (const star of BRIGHT_STARS) {
    const trueY = star.down * sky.pageHeight - sky.cameraY;
    if (isOffScreen(sky, trueY)) {
      continue;
    }
    const bent = bendStar(star.across * canvas.width, trueY);
    const x = Math.round(bent.x);
    const y = Math.round(bent.y);
    const brightness = twinkleBrightness(now, star, star.twinkleSeconds);
    const pulse = 0.45 + brightness * 0.55;
    context.globalAlpha = pulse;
    context.fillStyle = star.halo;
    drawPlus(context, x, y, 8, brightness > 0.5 ? 36 : 26);
    context.fillRect(x - 8, y - 8, 16, 16);
    context.fillStyle = star.color;
    drawPlus(context, x, y, 4, brightness > 0.5 ? 28 : 20);
    context.fillRect(x - 6, y - 6, 12, 12);
    context.fillStyle = "#ffffff";
    context.fillRect(x - 2, y - 2, 4, 4);
  }
}

export function drawConstellationStars(sky: StarDrawSurface, now: number) {
  const { context, canvas } = sky;
  const topSectionVisible = sky.heroHeight > 0 && sky.cameraY < sky.heroHeight;
  if (!topSectionVisible) {
    return;
  }
  let widthToFill = canvas.width;
  if (canvas.width <= PHONE_WIDTH) {
    widthToFill = canvas.width * CONSTELLATION_WIDTH_ON_PHONES;
  }
  const scale = Math.min(widthToFill / CONSTELLATION_PICTURE.width, sky.heroHeight / CONSTELLATION_PICTURE.height);
  const left = (canvas.width - CONSTELLATION_PICTURE.width * scale) / 2;
  const top = (sky.heroHeight - CONSTELLATION_PICTURE.height * scale) / 2 - sky.cameraY;
  const size = Math.max(2, Math.round(5 * scale));
  const haloSpan = Math.max(8, size * 3);

  for (let i = 0; i < constellationStars.length; i++) {
    const x = Math.round(left + constellationStars[i][0] * scale);
    const y = Math.round(top + constellationStars[i][1] * scale);
    const onScreen = x >= -haloSpan && x <= canvas.width + haloSpan && y >= -haloSpan && y <= canvas.height + haloSpan;
    if (!onScreen) {
      continue;
    }
    const brightness = twinkleAt(now, (i % 5) * 0.9, 2.5);
    context.fillStyle = sky.constellationColor;
    context.globalAlpha = 0.2 + 0.32 * brightness;
    drawPlus(context, x, y, Math.max(2, Math.round(size * 0.5)), haloSpan);
    context.fillStyle = sky.starColors[0];
    context.globalAlpha = 0.55 + 0.45 * brightness;
    context.fillRect(x - size / 2, y - size / 2, size, size);
    if (brightness > 0.6) {
      context.fillStyle = "#ffffff";
      context.globalAlpha = (brightness - 0.5) * 1.8;
      context.fillRect(x - 1, y - 1, 2, 2);
    }
  }
}
