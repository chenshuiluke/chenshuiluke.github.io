import type { GravityBody } from "./gravity";

// Position in page pixels. Anything that comes within `radius` is swallowed.
export type BlackHole = { x: number; y: number; radius: number };
export const START_RADIUS = 9;
export const MAX_RADIUS = 26;
// The hole's pull is written for this radius and scaled for others.
const REFERENCE_RADIUS = 18;

// The hole is painted on its own small canvas, shown at 2 screen pixels per art pixel.
export const HOLE_PIXEL = 2;
export const HOLE_WIDTH = 192;
export const HOLE_HEIGHT = 136;
// How big the dark shadow is painted, in art pixels, for a hole of a given radius.
export const shadowRadius = (radius: number) => radius * 0.65;
// The disk around the hole is tilted: it rises to the right. These turn a
// point into the disk's own frame (`along` its length, `across` its width).
const TILT_COS = 0.94, TILT_SIN = 0.342;
const DISK_LENGTH = 3.6, DISK_WIDTH = 0.8; // Half-sizes, in shadow radii.

// ---- Bending light ----

// Where the hole is on screen right now. SpaceSimulation writes it every frame
// and the sky reads it, so that everything behind the hole is distorted.
//   shadow  radius of the dark centre, in screen pixels
//   ring    radius at which light from directly behind the hole appears
// Both are zero while the simulation is paused.
export const holeOnScreen = { x: 0, y: 0, shadow: 0, ring: 0 };

// Beyond this distance the sky is left alone.
export const lensReach = () => Math.min(holeOnScreen.ring * 4.5, 190);

// 1 near the hole, easing to 0 at lensReach, so the distortion has no visible edge.
function lensStrength(distance: number) {
  const start = holeOnScreen.ring * 1.2;
  const t = Math.max(0, Math.min(1, (distance - start) / (lensReach() - start)));
  return 1 - t * t * (3 - 2 * t);
}

// Light that we see `seen` pixels from the hole really set out this far from
// it. A negative answer means it came from the far side and was bent all the
// way round. This is the standard formula for light passing a point mass.
export function lightCameFrom(seen: number) {
  return seen - holeOnScreen.ring ** 2 / seen * lensStrength(seen);
}

// The same thing the other way round, for a single star really at (x, y):
// where it appears, how much it is smeared around the hole (`stretch`, 1 = not
// at all, in the direction `aroundX/aroundY`), and where its faint second
// image appears on the opposite side of the hole (`mirror` is that image's brightness).
export function bendAroundHole(x: number, y: number) {
  const { ring } = holeOnScreen;
  const dx = x - holeOnScreen.x, dy = y - holeOnScreen.y;
  const distance = Math.hypot(dx, dy) || 1;
  if (ring === 0 || distance > lensReach()) return { x, y, stretch: 1, aroundX: 0, aroundY: 0, mirror: 0, mirrorX: 0, mirrorY: 0 };
  const bent = (distance + Math.sqrt(distance * distance + 4 * ring * ring)) / 2;
  const seen = distance + (bent - distance) * lensStrength(distance);
  const behind = bent - distance; // How far the second image sits from the hole, on the other side.
  return {
    x: holeOnScreen.x + dx / distance * seen,
    y: holeOnScreen.y + dy / distance * seen,
    stretch: seen / distance,
    aroundX: -dy / distance,
    aroundY: dx / distance,
    mirror: distance < ring * 2.5 ? 0.5 * (1 - distance / (ring * 2.5)) : 0,
    mirrorX: holeOnScreen.x - dx / distance * behind,
    mirrorY: holeOnScreen.y - dy / distance * behind,
  };
}

// How far a word at (x, y) leans toward the hole, and how much it swells.
export function textBulge(hole: BlackHole, x: number, y: number) {
  const dx = hole.x - x, dy = hole.y - y, distance = Math.hypot(dx, dy);
  const amount = Math.max(0, 1 - distance / 240) ** 2;
  return { x: dx / (distance + 40) * amount * 7, y: dy / (distance + 40) * amount * 7, scale: 1 + amount * .055 };
}

// ---- Pulling things in ----

// Swallowing something makes the hole bigger; heavier things more so.
export function growBlackHole(hole: BlackHole, mass: number) {
  hole.radius = Math.min(MAX_RADIUS, hole.radius + Math.max(1.2, Math.cbrt(Math.max(0, mass)) * .55));
}

// Local artistic gravity: flybys retain momentum; capture requires a close approach.
// This is a visual interaction, not a relativistic black-hole solver.
export function pullIntoHole(body: GravityBody, hole: BlackHole, dt: number) {
  const dx = hole.x - body.x, dy = hole.y - body.y;
  const distance = Math.hypot(dx, dy);
  const falloff = Math.max(0, 1 - distance / (320 + hole.radius * 4));
  if (falloff === 0) return;
  const force = 60_000_000 * falloff * hole.radius / REFERENCE_RADIUS / (distance * distance + 40 ** 2) ** 1.5;
  const drag = Math.exp(-Math.max(0, 1 - distance / 120) * 1.8 * dt);
  body.vx = (body.vx + dx * force * dt) * drag;
  body.vy = (body.vy + dy * force * dt) * drag;
  const speed = Math.hypot(body.vx, body.vy);
  if (speed > 1500) { body.vx *= 1500 / speed; body.vy *= 1500 / speed; }
}

// True if the body's straight path from (x, y) to where it is now passed inside
// the hole. Checking the whole path stops fast objects jumping clean over it.
export function crossedHorizon(x: number, y: number, body: GravityBody, hole: BlackHole) {
  const dx = body.x - x, dy = body.y - y;
  const length = dx * dx + dy * dy;
  const t = length ? Math.max(0, Math.min(1, ((hole.x - x) * dx + (hole.y - y) * dy) / length)) : 0;
  return Math.hypot(x + dx * t - hole.x, y + dy * t - hole.y) < hole.radius;
}

// How the hole distorts a nearby body: `amount` runs from 0 (untouched) to 1
// (at the horizon). The body is stretched along `angle` and squeezed across it.
export function tidalShape(body: GravityBody, hole: BlackHole, bodyRadius = 0) {
  const dx = hole.x - body.x, dy = hole.y - body.y;
  const distance = Math.max(0, Math.hypot(dx, dy) - bodyRadius);
  const amount = Math.max(0, 1 - Math.max(0, distance - hole.radius) / (65 + hole.radius * 2));
  return {
    amount,
    angle: Math.atan2(dy, dx) * 180 / Math.PI,
    stretch: 1 + 5 * amount ** 3,
    squeeze: 1 / (1 + 5 * amount ** 2),
    opacity: 1 - amount * Math.max(0, 1 - distance / 65),
  };
}

// Put a swallowed planet just outside a random edge of the screen, drifting back in.
export function respawnPlanet(body: GravityBody, width: number, height: number, cameraY: number, random = Math.random) {
  const edge = Math.floor(random() * 4);
  body.x = edge === 1 ? width + 140 : edge === 3 ? -140 : width * random();
  body.y = cameraY + (edge === 0 ? -140 : edge === 2 ? height + 140 : height * random());
  const angle = Math.atan2(cameraY + height / 2 - body.y, width / 2 - body.x);
  body.vx = Math.cos(angle) * 65;
  body.vy = Math.sin(angle) * 65;
}

// ---- Missiles (fired by the UFOs) ----

export type AntimatterMissile = { body: GravityBody; age: number; hit: boolean };

// Missiles are powered projectiles, not gravity sources or edible mass.
// Returns true on the step a missile hits the hole, which shrinks it.
export function stepAntimatter(missile: AntimatterMissile, hole: BlackHole, dt: number) {
  missile.age += dt;
  if (missile.hit) return false;
  const { body } = missile;
  const { x, y } = body;
  const heading = Math.atan2(body.vy, body.vx);
  const aim = Math.atan2(hole.y - y, hole.x - x) - heading;
  const error = Math.atan2(Math.sin(aim), Math.cos(aim));
  // Brief, forward-facing guidance with a 60-degree/second turn limit.
  // A sharp dodge or overshoot leaves a ballistic projectile, not a U-turn.
  if (missile.age < 1 && Math.abs(error) < Math.PI / 3) {
    const turn = Math.max(-Math.PI / 3 * dt, Math.min(Math.PI / 3 * dt, error));
    const speed = Math.min(800, Math.hypot(body.vx, body.vy) + 400 * dt);
    body.vx = Math.cos(heading + turn) * speed;
    body.vy = Math.sin(heading + turn) * speed;
  }
  pullIntoHole(body, hole, dt);
  body.x += body.vx * dt;
  body.y += body.vy * dt;
  if (!crossedHorizon(x, y, body, hole)) return false;
  hole.radius = Math.max(4, hole.radius * .92);
  missile.hit = true;
  missile.age = 0;
  body.x = hole.x; body.y = hole.y;
  return true;
}

// ---- Torn planets ----

// A torn planet: its picture cut into slices along the line to the hole.
// Each slice falls separately and is drawn stretched between its neighbours.
export type TidalStream = {
  fragments: (GravityBody & { swallowed: boolean; accreted?: boolean })[];
  diameter: number;
  age: number;
  angle: number;
};

export function createTidalStream(body: GravityBody, hole: BlackHole, diameter: number): TidalStream {
  const angle = Math.atan2(hole.y - body.y, hole.x - body.x);
  const distance = Math.hypot(hole.x - body.x, hole.y - body.y);
  return { diameter, age: 0, angle, fragments: Array.from({ length: 16 }, (_, i) => {
    const offset = ((i + .5) / 16 - .5) * diameter;
    return { x: body.x + Math.cos(angle) * offset, y: body.y + Math.sin(angle) * offset,
      vx: body.vx, vy: body.vy, mass: 0, swallowed: offset >= distance - hole.radius };
  }) };
}

export function stepTidalStream(stream: TidalStream, hole: BlackHole, dt: number) {
  stream.age += dt;
  for (const fragment of stream.fragments) {
    if (fragment.swallowed) continue;
    const { x, y } = fragment;
    pullIntoHole(fragment, hole, dt);
    fragment.x += fragment.vx * dt;
    fragment.y += fragment.vy * dt;
    fragment.swallowed = crossedHorizon(x, y, fragment, hole);
  }
}

// Join living slices at their midpoints, then taper small texture segments along
// that centerline. A swallowed neighbor ends at the hole, never its stale position.
export function drawTidalStream(context: CanvasRenderingContext2D, image: HTMLCanvasElement, stream: TidalStream, hole: BlackHole) {
  const { fragments, diameter, age } = stream;
  const baseWidth = diameter / fragments.length;
  context.save();
  context.imageSmoothingEnabled = false;
  fragments.forEach((fragment, i) => {
    if (fragment.swallowed) return;
    const previous = fragments[i - 1], next = fragments[i + 1];
    const forward = next && !next.swallowed ? Math.atan2(next.y - fragment.y, next.x - fragment.x)
      : Math.atan2(hole.y - fragment.y, hole.x - fragment.x);
    const leftX = previous && !previous.swallowed ? (previous.x + fragment.x) / 2 : fragment.x - Math.cos(forward) * baseWidth / 2;
    const leftY = previous && !previous.swallowed ? (previous.y + fragment.y) / 2 : fragment.y - Math.sin(forward) * baseWidth / 2;
    let rightX = next && !next.swallowed ? (next.x + fragment.x) / 2 : fragment.x + Math.cos(forward) * baseWidth / 2;
    let rightY = next && !next.swallowed ? (next.y + fragment.y) / 2 : fragment.y + Math.sin(forward) * baseWidth / 2;
    if (next?.swallowed) { rightX = hole.x; rightY = hole.y; }
    const dx = rightX - leftX, dy = rightY - leftY, length = Math.hypot(dx, dy);
    // Don't bridge widely separated debris with giant bars of stretched terrain.
    if (length < .1 || length > baseWidth * 6) return;
    const stretch = Math.max(1, length / baseWidth);
    for (let part = 0; part < 4; part++) {
      const t = (part + .5) / 4;
      const x = leftX + dx * t, y = leftY + dy * t;
      const distance = Math.hypot(x - hole.x, y - hole.y);
      const clearance = distance - hole.radius;
      if (clearance <= 0) continue;
      // Slices narrow and fade as they approach the horizon.
      const taper = Math.min(1, clearance / Math.max(30, diameter * .65));
      const height = diameter / stretch * taper;
      const fade = Math.min(1, clearance / 12);
      context.save();
      context.globalAlpha = Math.max(0, Math.min(1, (4 - age) * 2)) * fade;
      context.translate(Math.round(x), Math.round(y));
      context.rotate(Math.atan2(dy, dx));
      context.drawImage(image, (i + part / 4) * image.width / fragments.length, 0, image.width / fragments.length / 4, image.height,
        -length / 8 - .35, -height / 2, length / 4 + .7, height);
      context.restore();
    }
  });
  context.restore();
}

// ---- Painting the hole itself ----
// Everything below draws on the hole's own canvas. `shadow` is the radius of
// the dark centre in art pixels; every other size follows from it, so the
// picture stays sharp as the hole grows instead of being stretched.

// Coldest to hottest.
const HEAT = [[37, 24, 65], [79, 37, 100], [135, 47, 110], [197, 60, 77], [237, 87, 52], [255, 144, 56], [255, 195, 94], [255, 226, 157], [255, 250, 223]];
const hottest = HEAT.length - 1;

// `phase` runs 0 to 1 over one loop of the disk's swirling.
// `flare` is how brightly the disk is flaring after a meal: 1 at the moment
// the hole swallows a planet, fading to 0 about a second later. The flare
// follows the disk: it heats up, a bright wave runs inward along it, and a
// streak of light shoots out along its length.
export function paintBlackHole(pixels: Uint8ClampedArray, shadow: number, phase: number, flare = 0) {
  pixels.fill(0);
  const centreX = HOLE_WIDTH / 2, centreY = HOLE_HEIGHT / 2;
  const length = shadow * DISK_LENGTH, width = shadow * DISK_WIDTH;
  // Only the part of the canvas the picture can reach is visited.
  const streak = length * (1 + flare * 0.85); // How far the flare's streak reaches along the disk.
  const spanX = Math.min(centreX, Math.ceil(streak + 5)), spanY = Math.min(centreY, Math.ceil(shadow * 3.3 + 5));
  for (let y = centreY - spanY; y < centreY + spanY; y++) {
    for (let x = centreX - spanX; x < centreX + spanX; x++) {
      const px = x + 0.5 - centreX, py = y + 0.5 - centreY;
      const along = px * TILT_COS - py * TILT_SIN, across = px * TILT_SIN + py * TILT_COS;
      const distance = Math.hypot(px, py);
      const checker = (x & 1) ^ (y & 1);
      // The side of the disk turning toward us looks brighter than the side turning away.
      const approaching = along < 0;
      let heat = -1, alpha = 255;

      // A faint dithered glow around everything.
      if (distance < shadow * (2.7 + flare * 0.5) && (x + y) % 3 === 0) { heat = flare > 0.5 ? 2 : 1; alpha = 96 + flare * 80; }

      // Light from the far side of the disk, bent up over the top of the
      // shadow and, more thinly, under the bottom.
      const bentReach = shadow * (py < 0 ? 1.74 : 1.3) - Math.abs(px) * 0.1;
      if (distance < bentReach) {
        const out = (distance - shadow) / (bentReach - shadow);
        const swirl = Math.sin(Math.atan2(py, px) * 5 + phase * Math.PI * 2 + out * 6);
        heat = Math.max(1, Math.min(hottest, Math.round(7.4 - out * 5.6 + swirl * 0.8 + checker * 0.8 + (approaching ? 0.8 : -0.4) + flare * 2)));
        alpha = out > 0.82 ? 150 : 255;
      }

      // The shadow, with a thin ring of light hugging its edge.
      const inShadow = distance < shadow;
      if (!inShadow && distance < shadow + 1.1) { heat = approaching ? hottest : hottest - 1; alpha = 255; }

      // The near side of the disk, crossing in front of the shadow.
      const ring = Math.hypot(along / length, across / width); // 1 at the disk's outer edge.
      const inFront = across > shadow * 0.16 || distance > shadow * 1.18;
      const onDisk = ring > 0.3 && ring < 1 && inFront;
      if (onDisk) {
        const angle = Math.atan2(across / width, along / length);
        const bands = Math.sin(angle * 6 - phase * Math.PI * 2 + ring * 38);
        const flecks = Math.sin(angle * 23 + ring * 71 - phase * Math.PI * 4);
        // While flaring, a bright wave starts at the disk's outer edge and runs inward.
        const wave = flare > 0 ? Math.max(0, 1 - Math.abs(ring - flare) / 0.14) * 3 : 0;
        heat = Math.max(0, Math.min(hottest, Math.floor(2 + (1 - ring) * 5.4 + bands * 1.5 + flecks * 0.8 + checker * 0.7 + (approaching ? 1.2 : -0.3) + flare * 2 + wave)));
        alpha = ring > 0.94 ? 150 : 255;
      }

      const offset = (y * HOLE_WIDTH + x) * 4;
      if (inShadow && !onDisk) {
        pixels[offset] = 2; pixels[offset + 1] = 2; pixels[offset + 2] = 9; pixels[offset + 3] = 255;
      } else if (heat >= 0) {
        pixels[offset] = HEAT[heat][0]; pixels[offset + 1] = HEAT[heat][1]; pixels[offset + 2] = HEAT[heat][2]; pixels[offset + 3] = alpha;
      }
    }
  }
  // The flare's streak: a thin line of light along the disk, in front of the
  // shadow, two pixels thick near the hole and fading toward its tips.
  if (flare > 0.05) {
    for (let along = -Math.floor(streak); along <= streak; along++) {
      const fade = flare * (1 - Math.abs(along) / streak) ** 0.7;
      for (let row = 0; row < (Math.abs(along) < length * 0.5 ? 2 : 1); row++) {
        const across = shadow * 0.3 + row;
        const x = Math.round(centreX + along * TILT_COS + across * TILT_SIN);
        const y = Math.round(centreY - along * TILT_SIN + across * TILT_COS);
        if (x < 0 || y < 0 || x >= HOLE_WIDTH || y >= HOLE_HEIGHT) continue;
        pixels.set([...HEAT[fade > 0.45 ? hottest : hottest - 1], Math.round(255 * Math.min(1, fade * 1.6))], (y * HOLE_WIDTH + x) * 4);
      }
    }
  }

  // Loose embers circling just outside the disk.
  for (let i = 0; i < 14; i++) {
    const angle = i * Math.PI * 2 / 14 + phase * Math.PI * 2;
    const along = Math.cos(angle) * (length + i % 3 * 2), across = Math.sin(angle) * width * 1.25;
    const x = Math.round(centreX + along * TILT_COS + across * TILT_SIN);
    const y = Math.round(centreY - along * TILT_SIN + across * TILT_COS);
    if (x < 0 || y < 0 || x >= HOLE_WIDTH || y >= HOLE_HEIGHT) continue;
    pixels.set([...HEAT[i % 3 ? 5 : hottest], 220], (y * HOLE_WIDTH + x) * 4);
  }
}

// A strip of something the hole swallowed, circling in the ring around it.
export type AccretionShard = {
  image: HTMLCanvasElement;
  column: number;
  columns: number;
  born: number;
  angle: number;
};

export function feedAccretion(disk: AccretionShard[], image: HTMLCanvasElement, column: number, columns: number, born: number, angle: number) {
  if (disk.length >= 32) disk.shift();
  disk.push({ image, column, columns, born, angle });
}

// Swallowed strips spiral inward along the disk over five seconds, heating up
// and fading; on the far side they pass behind the shadow.
export function drawAccretion(context: CanvasRenderingContext2D, disk: AccretionShard[], seconds: number, shadow: number) {
  context.save();
  context.imageSmoothingEnabled = false;
  for (const shard of disk) {
    const age = seconds - shard.born;
    if (age < 0 || age >= 5) continue;
    const heat = age / 5;
    const fade = Math.min(1, age * 8, (5 - age) * .8);
    const radius = shadow * (3.3 - heat * 1.4) + (shard.column % 4 - 1.5) * .7;
    const orbit = shard.angle + shard.column * .17 + age * (2.5 + shard.column % 3 * .2) + age * age * .15;
    for (let part = 0; part < 3; part++) {
      const angle = orbit - part * (.07 + heat * .15);
      const along = Math.cos(angle) * radius, across = Math.sin(angle) * radius * DISK_WIDTH / DISK_LENGTH;
      const px = along * TILT_COS + across * TILT_SIN, py = -along * TILT_SIN + across * TILT_COS;
      // Leave room for the whole pixel patch, not just its center, behind the core.
      if (across <= shadow * 0.18 && Math.hypot(px, py) < shadow * 1.45) continue;
      const x = Math.round(HOLE_WIDTH / 2 + px), y = Math.round(HOLE_HEIGHT / 2 + py);
      const alpha = fade * (1 - part * .22);
      context.globalAlpha = alpha;
      context.drawImage(shard.image, shard.column * shard.image.width / shard.columns,
        shard.image.height * (.2 + part * .2), shard.image.width / shard.columns, shard.image.height * .2,
        x - 2, y - 1, 4, 2);
      context.globalAlpha = alpha * heat * .75;
      context.fillStyle = heat < .6 ? "#ffb35c" : "#fff0c4";
      context.fillRect(x - 2, y - 1, 4, 2);
    }
  }
  context.restore();
}

// A missile hit: for under a second, shards fly off the disk and cracks of
// light cut across the shadow. `age` is seconds since the hit.
export function drawBlackHoleDamage(context: CanvasRenderingContext2D, age: number, shadow: number) {
  if (age < 0 || age >= .7) return;
  const fade = 1 - age / .7;
  const centreX = HOLE_WIDTH / 2, centreY = HOLE_HEIGHT / 2;
  const unit = shadow / 11; // The cracks were drawn for a shadow 11 pixels across; scale them to this one.
  const at = (x: number, y: number, w: number, h: number) =>
    context.fillRect(Math.round(centreX + x * unit), Math.round(centreY + y * unit), Math.max(1, Math.round(w * unit)), Math.max(1, Math.round(h * unit)));
  context.save();
  context.globalAlpha = fade;
  for (let i = 0; i < 24; i++) {
    const angle = i * Math.PI / 12 + age * 2;
    const radius = i % 3 ? 13 + age * 9 : 18 + age * 22;
    context.fillStyle = i % 2 ? "#99f4ff" : "#d18bff";
    at(Math.cos(angle) * radius, Math.sin(angle) * radius * .8, i % 3 ? 2 : 3, 2);
  }
  context.globalAlpha = fade * fade;
  context.fillStyle = age < .12 ? "#f1ffff" : "#b2a1ff";
  for (let i = 0; i < 7; i++) {
    at(-5 + (i % 3) * 2, -10 + i * 3, 3, 4);
    if (i > 2 && i < 6) at(-2 + i, -7 + i * 2, 4, 2);
  }
  // Dark gaps make the normally continuous disk appear broken on impact.
  context.globalAlpha = fade * .85;
  context.fillStyle = "#090816";
  at(-30, 6, 5, 3);
  at(18, -10, 7, 3);
  context.restore();
}
