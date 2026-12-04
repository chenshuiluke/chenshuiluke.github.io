// The missiles UFOs fire at the black hole.
//
// A missile flies fast and, for its first second, steers gently toward the
// hole. A hit makes the hole a little smaller and leaves a ring of sparks for
// a moment. A miss simply flies on until it runs out of time.
//
// The simulation calls these from step-physics.ts (firing and moving) and
// draw-space.ts (drawing), both in src/components/SpaceSimulation/.
import { passedThroughHole, pullTowardHole, shrinkBlackHole, type BlackHole } from "./black-hole";
import type { Body } from "./gravity";
import { keepBetween } from "./pixel-art";
import type { Ufo } from "./ufos";

export type Missile = {
  body: Body; // Where it is and how fast it is going.
  age: number; // Seconds since it was fired.
  hasHit: boolean; // It has struck the hole.
  secondsSinceHit: number; // Counts up from the moment it struck.
};

const FIRING_RANGE = 600; // A UFO only fires when the hole is within this many pixels.
const LAUNCH_SPEED = 600; // pixels per second
const TOP_SPEED = 800; // pixels per second
const SPEEDING_UP = 400; // It gains this much speed every second while it is steering.
const SECONDS_BETWEEN_SHOTS = 8; // For one UFO. Each crew adds a little more, so they fall out of step.
const SECONDS_OF_STEERING = 1; // After this long it stops steering and flies straight.
// It can only steer toward a hole that is roughly ahead of it (within 60
// degrees either side), and it turns at most 60 degrees a second. So if the
// hole dodges sharply, the missile misses instead of looping back.
const WIDEST_AIM = Math.PI / 3; // 60 degrees, written in radians
const FASTEST_TURN = Math.PI / 3; // 60 degrees per second
const SECONDS_OF_FLIGHT = 3; // A miss disappears after this long.
const SECONDS_OF_SPARKS = 0.4; // How long the ring of sparks lasts after a hit.

// Fires a missile from the UFO at the hole, if it can. Gives back the missile, or null if it did not fire.
export function fireMissile(ufo: Ufo, hole: BlackHole): Missile | null {
  const gapX = hole.x - ufo.body.x;
  const gapY = hole.y - ufo.body.y;
  const distance = Math.hypot(gapX, gapY);
  const stillReloading = ufo.secondsUntilCanFire > 0;
  const outOfRange = distance > FIRING_RANGE;
  const insideTheHole = distance < hole.radius;
  if (stillReloading || outOfRange || insideTheHole) {
    return null;
  }
  ufo.secondsUntilCanFire = SECONDS_BETWEEN_SHOTS + ufo.crew * 0.5;
  return {
    body: {
      x: ufo.body.x,
      y: ufo.body.y,
      speedX: gapX / distance * LAUNCH_SPEED,
      speedY: gapY / distance * LAUNCH_SPEED,
      mass: 0,
    },
    age: 0,
    hasHit: false,
    secondsSinceHit: 0,
  };
}

// Moves the missile forward by `seconds`. Returns true on the step it hits the hole.
export function moveMissile(missile: Missile, hole: BlackHole, seconds: number) {
  missile.age += seconds;
  if (missile.hasHit) {
    missile.secondsSinceHit += seconds;
    return false;
  }
  const body = missile.body;
  const fromX = body.x;
  const fromY = body.y;

  // Which way it is flying now, which way the hole is, and the turn needed to face it.
  const heading = Math.atan2(body.speedY, body.speedX);
  const towardHole = Math.atan2(hole.y - body.y, hole.x - body.x);
  // The difference of two angles can come out as a huge turn the long way
  // round. This squeezes it into the short way: between half a turn left and half a turn right.
  const turnNeeded = Math.atan2(Math.sin(towardHole - heading), Math.cos(towardHole - heading));

  const stillSteering = missile.age < SECONDS_OF_STEERING;
  const holeIsAhead = Math.abs(turnNeeded) < WIDEST_AIM;
  if (stillSteering && holeIsAhead) {
    const mostTurn = FASTEST_TURN * seconds;
    const turn = keepBetween(turnNeeded, -mostTurn, mostTurn);
    const speed = Math.min(TOP_SPEED, Math.hypot(body.speedX, body.speedY) + SPEEDING_UP * seconds);
    body.speedX = Math.cos(heading + turn) * speed;
    body.speedY = Math.sin(heading + turn) * speed;
  }

  pullTowardHole(body, hole, seconds);
  body.x += body.speedX * seconds;
  body.y += body.speedY * seconds;
  if (!passedThroughHole(fromX, fromY, body, hole)) {
    return false;
  }

  shrinkBlackHole(hole);
  missile.hasHit = true;
  // The ring of sparks is drawn where the missile is, so put it at the hole's centre.
  body.x = hole.x;
  body.y = hole.y;
  return true;
}

// True once the missile has nothing left to show: its sparks have faded, or it missed and timed out.
export function isMissileFinished(missile: Missile) {
  if (missile.hasHit) {
    return missile.secondsSinceHit >= SECONDS_OF_SPARKS;
  }
  return missile.age >= SECONDS_OF_FLIGHT;
}

// Draws one missile. `now` is the time in seconds, used to make its tail flicker.
export function drawMissile(context: CanvasRenderingContext2D, missile: Missile, now: number) {
  context.save();
  context.translate(Math.round(missile.body.x), Math.round(missile.body.y));
  if (missile.hasHit) {
    drawSparkRing(context, missile.secondsSinceHit);
  } else {
    drawFlyingMissile(context, missile, now);
  }
  context.restore();
}

// After a hit: an outer ring of twelve cyan/violet sparks plus a fast-fading bright inner shockwave ring.
function drawSparkRing(context: CanvasRenderingContext2D, secondsSinceHit: number) {
  const fade = Math.max(0, 1 - secondsSinceHit / SECONDS_OF_SPARKS);
  context.globalAlpha = fade;
  const ringRadius = 22 + secondsSinceHit * 175;
  for (let i = 0; i < 12; i++) {
    const angle = i * Math.PI / 6;
    context.fillStyle = i % 2 === 0 ? "#b8a3ff" : "#67d4f6";
    context.fillRect(Math.round(Math.cos(angle) * ringRadius) - 2, Math.round(Math.sin(angle) * ringRadius) - 2, 5, 5);
  }
  const innerFade = Math.max(0, 1 - secondsSinceHit / (SECONDS_OF_SPARKS * 0.55));
  if (innerFade > 0) {
    context.globalAlpha = innerFade;
    const innerRadius = 14 + secondsSinceHit * 115;
    context.fillStyle = "#f2ffff";
    for (let i = 0; i < 8; i++) {
      const angle = i * Math.PI / 4 + 0.2;
      context.fillRect(Math.round(Math.cos(angle) * innerRadius) - 1, Math.round(Math.sin(angle) * innerRadius) - 1, 3, 3);
    }
  }
}

// In flight: a bright head pointing the way it is going, with a tail that flickers longer and shorter.
// Each fillRect is (left, top, width, height) in pixels, measured from the missile's centre with "forward" to the right.
function drawFlyingMissile(context: CanvasRenderingContext2D, missile: Missile, now: number) {
  context.rotate(Math.atan2(missile.body.speedY, missile.body.speedX));
  // The tail is 0, 3 or 6 pixels longer, changing 18 times a second.
  const extraTail = (Math.floor(now * 18) % 3) * 3;
  // Tail: a cosmic-violet outer flame with a celestial-cyan streak down its middle.
  context.fillStyle = "#7c5ee0";
  context.fillRect(-28 - extraTail, -3, 26 + extraTail, 6);
  context.fillStyle = "#67d4f6";
  context.fillRect(-20 - extraTail, -1, 22 + extraTail, 2);
  // Head: a cyan block with an ice-white tip.
  context.fillRect(-6, -4, 8, 8);
  context.fillStyle = "#f4ffff";
  context.fillRect(-3, -2, 10, 4);
  // Two small violet fins.
  context.fillStyle = "#c4b0ff";
  context.fillRect(-8, -6, 3, 3);
  context.fillRect(-8, 3, 3, 3);
}
