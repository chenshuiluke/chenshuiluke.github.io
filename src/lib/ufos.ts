import type { GravityBody } from "./gravity";
import type { AntimatterMissile, BlackHole } from "./black-hole";

export const UFO_WIDTH = 32; // The sprite, in art pixels. It is shown at twice this size.
export const UFO_HEIGHT = 26;
const FRAMES = 10;
const BEAM_SECONDS = 3.4;
export type Ufo = {
  body: GravityBody;
  kind: number; // Which of the three crews is flying.
  age: number; // Seconds since it appeared.
  delay: number; // Seconds until it appears.
  targetX: number; // Where it is cruising to.
  targetY: number;
  retarget: number; // Seconds until it picks somewhere new.
  panic: boolean; // The black hole is too close.
  fuel: number; // 0 to 1, burnt while boosting away from the hole.
  boosting: boolean;
  thrustAngle: number;
  weaponCooldown: number;
  beam: number; // Seconds left of the tractor beam; zero when it is off.
  nextBeamAt: number; // The age at which it may next stop and beam something up.
};

export function createUfo(index: number, width: number, height: number, cameraY: number, random = Math.random): Ufo {
  const right = index % 2 === 0;
  return {
    body: { x: width * (right ? .84 : .14), y: cameraY + height * (right ? .28 : .6), vx: right ? -28 : 28, vy: 0, mass: 3 },
    kind: index % 3, age: 0, delay: index * 2 + .6,
    targetX: width * (right ? .15 : .85), targetY: cameraY + height * (.25 + random() * .45), retarget: 5, panic: false,
    fuel: 1, boosting: false, thrustAngle: 0, weaponCooldown: .3,
    beam: 0, nextBeamAt: 3 + random() * 5,
  };
}

// Powered craft steer; the shared gravity integrator still owns their positions.
export function steerUfo(ufo: Ufo, dt: number, width: number, height: number, cameraY: number, hole: BlackHole, random = Math.random) {
  ufo.age += dt;
  ufo.weaponCooldown = Math.max(0, ufo.weaponCooldown - dt);
  ufo.retarget -= dt;
  const { body } = ufo;
  if (ufo.retarget <= 0 || Math.hypot(body.x - ufo.targetX, body.y - ufo.targetY) < 35) {
    ufo.targetX = width * (body.x < width / 2 ? .72 + random() * .14 : .14 + random() * .14);
    ufo.targetY = cameraY + height * (.2 + random() * .55);
    ufo.retarget = 4 + random() * 4;
  }
  const distance = Math.hypot(body.x - hole.x, body.y - hole.y);
  // Once frightened, a UFO stays frightened until it is well clear.
  ufo.panic = distance < (ufo.panic ? 340 : 220);
  ufo.boosting = ufo.panic && (ufo.boosting ? ufo.fuel > 0 : ufo.fuel > .55);
  // A calm UFO with room below it sometimes stops to beam up a cow.
  const roomBelow = body.x > 60 && body.x < width - 60 && body.y > cameraY + 60 && body.y < cameraY + height - 220;
  if (ufo.panic) ufo.beam = 0;
  else if (ufo.beam > 0) ufo.beam -= dt;
  else if (ufo.age > ufo.nextBeamAt && roomBelow) {
    ufo.beam = BEAM_SECONDS;
    ufo.nextBeamAt = ufo.age + 9 + random() * 6;
  }
  ufo.fuel = Math.max(0, Math.min(1, ufo.fuel + dt * (ufo.boosting ? -1.15 : ufo.panic ? .03 : .16)));
  const dx = ufo.panic ? body.x - hole.x : ufo.targetX - body.x;
  const dy = ufo.panic ? body.y - hole.y : ufo.targetY - body.y;
  const length = Math.hypot(dx, dy) || 1;
  ufo.thrustAngle = Math.atan2(dy, dx);
  const speed = ufo.boosting ? 280 : ufo.panic ? 110 : ufo.beam > 0 ? 0 : 48;
  // Finite fuel and thrust: escape is possible, but the innermost pull still wins.
  const limit = (ufo.boosting ? 1100 : ufo.panic ? 260 : 75) * dt;
  body.vx += Math.max(-limit, Math.min(limit, dx / length * speed - body.vx));
  body.vy += Math.max(-limit, Math.min(limit, dy / length * speed - body.vy));
}

export function fireAntimatter(ufo: Ufo, hole: BlackHole): AntimatterMissile | null {
  const dx = hole.x - ufo.body.x, dy = hole.y - ufo.body.y, distance = Math.hypot(dx, dy);
  if (ufo.delay > 0 || ufo.weaponCooldown > 0 || distance > 600 || distance < hole.radius) return null;
  ufo.weaponCooldown = 8 + ufo.kind * .5;
  return { body: { x: ufo.body.x, y: ufo.body.y, vx: dx / distance * 600, vy: dy / distance * 600, mass: 0 }, age: 0, hit: false };
}

export function drawAntimatter(context: CanvasRenderingContext2D, missile: AntimatterMissile, seconds: number) {
  context.save();
  context.translate(Math.round(missile.body.x), Math.round(missile.body.y));
  if (missile.hit) {
    context.globalAlpha = Math.max(0, 1 - missile.age / .4);
    const radius = 22 + missile.age * 170;
    for (let i = 0; i < 12; i++) {
      const angle = i * Math.PI / 6;
      context.fillStyle = i % 2 ? "#9cfbff" : "#dd9aff";
      context.fillRect(Math.round(Math.cos(angle) * radius), Math.round(Math.sin(angle) * radius), 5, 5);
    }
  } else {
    context.rotate(Math.atan2(missile.body.vy, missile.body.vx));
    const flicker = Math.floor(seconds * 18) % 3 * 3;
    context.fillStyle = "#8453cf";
    context.fillRect(-28 - flicker, -3, 26 + flicker, 6);
    context.fillStyle = "#67eaff";
    context.fillRect(-20 - flicker, -1, 22 + flicker, 2);
    context.fillRect(-6, -4, 8, 8);
    context.fillStyle = "#f4ffff";
    context.fillRect(-3, -2, 10, 4);
    context.fillStyle = "#d5a1ff";
    context.fillRect(-8, -6, 3, 3); context.fillRect(-8, 3, 3, 3);
  }
  context.restore();
}

// ---- The sprites ----
// Each UFO is a 32x26 pixel picture: an alien under a glass dome on a saucer.
// Ten pictures per crew: 0-6 cruising, 7 a blink, 8-9 panicking.

type Color = readonly [number, number, number];
const ink: Color = [13, 19, 40], glass: Color = [24, 52, 74], glassLight: Color = [116, 205, 219];
const cream: Color = [250, 237, 191], eye: Color = [9, 17, 33], red: Color = [255, 99, 97];
const darker = (color: Color, by = 0.62): Color => [color[0] * by, color[1] * by, color[2] * by];
const crews = [
  { skin: [144, 220, 109], light: [213, 255, 152], shade: [54, 119, 97], hull: [111, 172, 188], trim: [151, 245, 224] },
  { skin: [184, 137, 229], light: [237, 188, 250], shade: [94, 69, 153], hull: [179, 134, 105], trim: [255, 204, 109] },
  { skin: [244, 135, 121], light: [255, 210, 161], shade: [157, 71, 105], hull: [115, 127, 193], trim: [191, 177, 255] },
] as const;

export function paintUfo(pixels: Uint8ClampedArray, kind: number, frame: number) {
  pixels.fill(0);
  const crew = crews[kind % crews.length], panic = frame >= 8, blink = frame === 7;
  const pixel = (x: number, y: number, color: Color) => {
    if (x < 0 || y < 0 || x >= UFO_WIDTH || y >= UFO_HEIGHT) return;
    pixels.set([...color, 255], (y * UFO_WIDTH + x) * 4);
  };
  const rect = (x: number, y: number, w: number, h: number, color: Color) => {
    for (let py = y; py < y + h; py++) for (let px = x; px < x + w; px++) pixel(px, py, color);
  };

  // Aerial with a bulb that blinks (red when panicking).
  rect(15, 2, 2, 2, ink);
  rect(15, 0, 2, 2, panic ? red : frame % 4 < 2 ? crew.trim : cream);

  // Glass dome: dark outline, then the glass, then two highlights.
  rect(12, 3, 8, 1, ink); rect(10, 4, 12, 1, ink); rect(9, 5, 14, 1, ink); rect(8, 6, 16, 7, ink);
  rect(12, 4, 8, 1, glassLight); rect(10, 5, 12, 1, glass); rect(9, 6, 14, 7, glass);
  rect(10, 6, 1, 3, glassLight); pixel(11, 5, glassLight); pixel(11, 6, cream);
  pixel(21, 8, glassLight); pixel(21, 9, glassLight);

  // The pilot's head fills most of the dome.
  rect(12, 5, 8, 1, crew.light); rect(11, 6, 10, 5, crew.skin); rect(12, 11, 8, 2, crew.shade);
  rect(11, 6, 1, 4, crew.light); rect(20, 6, 1, 5, crew.shade);
  if (kind === 0) {
    // Mint pilot: two big dark slanted eyes.
    if (blink) { rect(12, 8, 3, 1, eye); rect(17, 8, 3, 1, eye); }
    else {
      rect(12, 7, 3, 3, eye); rect(17, 7, 3, 3, eye);
      pixel(14, 9, crew.skin); pixel(17, 9, crew.skin); // Cut corners make them slant.
      pixel(13, 7, cream); pixel(18, 7, cream);
    }
    pixel(12, 4, crew.skin); pixel(19, 4, crew.skin); // Feeler tips.
  } else if (kind === 1) {
    // Violet cyclops: one large eye, and little horns.
    pixel(10, 6, crew.light); pixel(21, 6, crew.shade);
    if (blink) rect(13, 8, 6, 1, eye);
    else {
      rect(13, 6, 6, 5, cream); rect(15, 7, 2, 3, eye);
      pixel(15, 7, glassLight);
    }
  } else {
    // Coral navigator: three eyes that glance about, and tentacles draped over the rim.
    for (let i = 0; i < 3; i++) {
      if (blink) rect(12 + i * 3, 7, 2, 1, eye);
      else {
        rect(12 + i * 3, 6, 2, 3, cream);
        pixel(12 + i * 3 + (frame % 4 < 2 ? 0 : 1), 7, eye);
      }
    }
  }
  // Mouth: a small line, or wide open in a panic, with a bead of sweat.
  if (panic) { rect(15, 10, 2, 2, eye); pixel(22, 6, cream); pixel(22, 7, glassLight); }
  else rect(kind === 1 ? 14 : 15, 11, kind === 1 ? 4 : 2, 1, eye);

  // Saucer: outline first, then a lit top, a band of running lights, and a shaded underside.
  const hullDark = darker(crew.hull);
  rect(6, 13, 20, 1, ink); rect(3, 14, 26, 1, ink); rect(1, 15, 30, 1, ink); rect(0, 16, 32, 2, ink);
  rect(1, 18, 30, 1, ink); rect(4, 19, 24, 1, ink); rect(8, 20, 16, 1, ink);
  rect(7, 13, 18, 1, crew.trim);
  rect(4, 14, 24, 1, crew.hull); rect(6, 14, 8, 1, cream);
  rect(2, 15, 28, 1, crew.hull);
  rect(1, 16, 30, 1, crew.hull);
  for (let x = 1; x < 31; x++) pixel(x, 17, x % 2 ? crew.hull : hullDark); // Dithered edge of the shadow.
  rect(2, 18, 28, 1, hullDark);
  rect(5, 19, 22, 1, glass);
  // Five lights; a bright one chases round the rim.
  for (let i = 0; i < 5; i++) {
    const turn = (i + frame) % 5;
    rect(3 + i * 6, 16, 2, 1, panic ? (frame + i) % 2 ? red : cream : turn === 0 ? cream : turn === 1 ? crew.trim : hullDark);
  }
  if (kind === 2) {
    for (let i = 0; i < 3; i++) {
      const length = 2 + (frame + i) % 2;
      rect(11 + i * 4, 12, 2, length, crew.skin);
      pixel(11 + i * 4, 12 + length - 1, crew.light);
    }
  }
  // Engine glow underneath, flickering.
  rect(11, 20, 10, 1, crew.trim);
  rect(12, 21, 8, 1, frame % 2 ? cream : glassLight);
  for (let x = 13; x < 19; x++) if ((x + frame) % 2) pixel(x, 22, glassLight);
  pixel(15 + frame % 2, 23, glassLight);
}

export function createUfoAtlas() {
  const atlas = document.createElement("canvas");
  atlas.width = UFO_WIDTH * FRAMES; atlas.height = UFO_HEIGHT * 3;
  const context = atlas.getContext("2d");
  if (!context) return null;
  const image = context.createImageData(UFO_WIDTH, UFO_HEIGHT);
  for (let kind = 0; kind < 3; kind++) for (let frame = 0; frame < FRAMES; frame++) {
    paintUfo(image.data, kind, frame);
    context.putImageData(image, frame * UFO_WIDTH, kind * UFO_HEIGHT);
  }
  return atlas;
}

// One row of text per row of pixels: W white, B black, P pink.
const COW = [
  ".BWWWBWW..",
  "WWWBWWWWWB",
  ".WWWWWWWPW",
  ".W.W..W.W.",
];
const COW_COLORS: Record<string, string> = { W: "#f6f1e4", B: "#1b1b2b", P: "#ff9fb0" };

// A cone of green light under the saucer, with a cow on its way up.
// `unit` is the size of one art pixel on screen.
function drawBeam(context: CanvasRenderingContext2D, ufo: Ufo, seconds: number, unit: number, top: number) {
  const progress = 1 - ufo.beam / BEAM_SECONDS; // 0 as the beam switches on, 1 as it ends.
  const rows = 30;
  // The beam grows downward quickly, then holds.
  const shown = Math.min(rows, Math.floor(progress * 8 * rows));
  const shimmer = Math.floor(seconds * 8);
  for (let row = 0; row < shown; row++) {
    const half = 3 + Math.floor(row * 0.3); // Half the beam's width here, in art pixels.
    context.globalAlpha = 0.34 * (1 - row / rows * 0.6) * Math.min(1, ufo.beam * 3);
    for (let column = -half; column < half; column++) {
      // A moving checkerboard, so the light looks dithered and alive.
      if ((column + row + shimmer) % 2) continue;
      context.fillStyle = Math.abs(column) >= half - 1 ? "#7df2c4" : "#d6ffe9";
      context.fillRect(column * unit, top + row * unit, unit, unit);
    }
  }
  if (progress < 0.12 || progress > 0.94) return;
  const rise = (progress - 0.12) / 0.82;
  const cowTop = top + Math.round((rows - 6) * (1 - rise)) * unit;
  const sway = Math.round(Math.sin(seconds * 5)) * unit;
  context.globalAlpha = Math.min(1, ufo.beam * 3);
  COW.forEach((line, y) => [...line].forEach((pixel, x) => {
    if (pixel === ".") return;
    context.fillStyle = COW_COLORS[pixel];
    context.fillRect((x - 5) * unit + sway, cowTop + y * unit, unit, unit);
  }));
}

export function drawUfo(context: CanvasRenderingContext2D, atlas: HTMLCanvasElement, ufo: Ufo, seconds: number) {
  const frame = ufo.panic ? 8 + Math.floor(seconds * 2) % 2 : Math.floor(seconds * 4 + ufo.kind * 2) % 8;
  const unit = 2; // Screen pixels per art pixel.
  const size = UFO_WIDTH * unit;
  context.save();
  context.imageSmoothingEnabled = false;
  context.globalAlpha = Math.min(1, ufo.age * 2);
  context.translate(Math.round(ufo.body.x), Math.round(ufo.body.y + Math.sin(seconds * 2 + ufo.kind) * 2));
  if (ufo.boosting) {
    context.save();
    context.rotate(ufo.thrustAngle);
    context.scale(size / 128, size / 128);
    const pulse = Math.floor(seconds * 8) % 3 * 3;
    context.fillStyle = "#6d59c4";
    context.fillRect(-48 - 34 - pulse, -5, 38 + pulse, 10);
    context.fillStyle = "#68e3ed";
    context.fillRect(-48 - 23 - pulse, -3, 28 + pulse, 6);
    context.fillStyle = "#fff0c2";
    context.fillRect(-48 - 12, -2, 17, 4);
    context.restore();
  }
  // Keep the tiny face level and pixel-aligned instead of rotating away its eyes.
  const height = UFO_HEIGHT * unit;
  if (ufo.beam > 0) drawBeam(context, ufo, seconds, unit, Math.floor(height / 2) - unit);
  context.globalAlpha = Math.min(1, ufo.age * 2);
  context.drawImage(atlas, frame * UFO_WIDTH, ufo.kind * UFO_HEIGHT, UFO_WIDTH, UFO_HEIGHT, -Math.floor(size / 2), -Math.floor(height / 2), size, height);
  context.restore();
}
