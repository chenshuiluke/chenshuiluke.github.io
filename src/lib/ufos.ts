// UFOs: how the flying saucers behave.
//
// A UFO cruises back and forth across the screen. Now and then it stops and
// beams up a cow. If the black hole comes close it panics and flees, firing
// its boosters while it has fuel. It also shoots missiles at the hole.
//
// This file decides what a UFO does. Three others finish the job:
//   gravity.ts    moves it (a UFO only changes its own speed; gravity moves everything)
//   missiles.ts   the missiles it fires
//   ufo-art.ts    drawing it
//
// The simulation calls steerUfo from step-physics.ts in src/components/SpaceSimulation/.
import type { BlackHole } from "./black-hole";
import type { Body } from "./gravity";
import { keepBetween } from "./pixel-art";
import { isNearView, type View } from "./screen";

export const CREWS = 3; // There are three different aliens. Each UFO is flown by one of them.

export type Ufo = {
  body: Body; // Where it is and how fast it is going. Gravity moves this.
  crew: number; // Which alien is flying: 0, 1 or 2.
  launchIn: number; // Seconds until it appears. Zero or less once it is flying.
  age: number; // Seconds since it appeared.
  targetX: number; // The spot it is cruising toward, in page pixels.
  targetY: number;
  secondsUntilNewTarget: number;
  panicking: boolean; // The black hole is too close.
  boosting: boolean; // Its boosters are firing.
  fuel: number; // For the boosters: 1 is a full tank, 0 is empty.
  thrustAngle: number; // The direction it is pushing itself, in radians.
  secondsUntilCanFire: number; // Counts down after each missile.
  beamSecondsLeft: number; // How much longer its tractor beam stays on. Zero when the beam is off.
  nextBeamAtAge: number; // It will not beam up another cow before it is this old, in seconds.
};

export const BEAM_SECONDS = 3.4; // How long the tractor beam stays on.
const UFO_MASS = 3;
const CRUISING_SPEED = 28; // pixels per second, when it first appears
const TARGET_REACHED = 35; // Within this many pixels of its target, it picks a new one.

// The black hole frightens a UFO when it comes this close...
const PANIC_STARTS = 220; // pixels
// ...and the UFO stays frightened until the hole is this far away. The gap
// between the two stops it flickering between calm and panic at the boundary.
const PANIC_ENDS = 340; // pixels
// The boosters need this much fuel to start, but once firing they run the tank dry.
const FUEL_TO_START_BOOSTING = 0.55;
// A UFO only stops to beam up a cow where there is room for the beam under it.
const ROOM_FOR_BEAM_BELOW = 220; // pixels
const ROOM_AT_OTHER_EDGES = 60; // pixels

// The four ways a UFO can be flying, and how each one flies.
//   speed          how fast it tries to go, in pixels per second
//   quickness      the most its speed can change in one second: how sharply it can turn or stop
//   fuelPerSecond  how fast the tank fills (or, if negative, empties)
const WAYS_OF_FLYING = {
  boosting: { speed: 280, quickness: 1100, fuelPerSecond: -1.15 },
  fleeing: { speed: 110, quickness: 260, fuelPerSecond: 0.03 }, // Panicking, but out of fuel.
  beaming: { speed: 0, quickness: 75, fuelPerSecond: 0.16 }, // Hovering over a cow.
  cruising: { speed: 48, quickness: 75, fuelPerSecond: 0.16 },
};

function wayOfFlying(ufo: Ufo) {
  if (ufo.boosting) {
    return WAYS_OF_FLYING.boosting;
  }
  if (ufo.panicking) {
    return WAYS_OF_FLYING.fleeing;
  }
  if (ufo.beamSecondsLeft > 0) {
    return WAYS_OF_FLYING.beaming;
  }
  return WAYS_OF_FLYING.cruising;
}

// Makes UFO number `index` (0 is the first). Even-numbered ones start on the
// right of the screen heading left; odd-numbered ones start on the left.
export function createUfo(index: number, view: View): Ufo {
  const width = view.right - view.left;
  const height = view.bottom - view.top;
  const startsOnRight = index % 2 === 0;
  return {
    body: {
      x: width * (startsOnRight ? 0.84 : 0.14),
      y: view.top + height * (startsOnRight ? 0.28 : 0.6),
      speedX: startsOnRight ? -CRUISING_SPEED : CRUISING_SPEED,
      speedY: 0,
      mass: UFO_MASS,
    },
    crew: index % CREWS,
    // They appear one at a time, two seconds apart.
    launchIn: index * 2 + 0.6,
    age: 0,
    targetX: width * (startsOnRight ? 0.15 : 0.85),
    targetY: view.top + height * (0.25 + Math.random() * 0.45),
    secondsUntilNewTarget: 5,
    panicking: false,
    boosting: false,
    fuel: 1,
    thrustAngle: 0,
    secondsUntilCanFire: 0.3,
    beamSecondsLeft: 0,
    nextBeamAtAge: 3 + Math.random() * 5,
  };
}

// Sends a UFO back to the start with the next alien at the controls. Used
// when one has been swallowed, has flown far off screen, or has been around too long.
export function relaunchUfo(ufo: Ufo, view: View) {
  const fresh = createUfo((ufo.crew + 1) % CREWS, view);
  fresh.launchIn = 4 + Math.random() * 3;
  Object.assign(ufo, fresh);
}

// Decides what the UFO does for the next `seconds` and changes its speed to match.
export function steerUfo(ufo: Ufo, seconds: number, view: View, hole: BlackHole) {
  ufo.age += seconds;
  ufo.secondsUntilCanFire = Math.max(0, ufo.secondsUntilCanFire - seconds);
  ufo.secondsUntilNewTarget -= seconds;

  chooseTarget(ufo, view);
  reactToHole(ufo, hole);
  runTractorBeam(ufo, seconds, view);

  const way = wayOfFlying(ufo);
  ufo.fuel = keepBetween(ufo.fuel + way.fuelPerSecond * seconds, 0, 1);

  // Which way to go: straight away from the hole if panicking, otherwise toward the target.
  let goX = ufo.targetX - ufo.body.x;
  let goY = ufo.targetY - ufo.body.y;
  if (ufo.panicking) {
    goX = ufo.body.x - hole.x;
    goY = ufo.body.y - hole.y;
  }
  const length = Math.hypot(goX, goY) || 1;
  ufo.thrustAngle = Math.atan2(goY, goX);

  // Nudge its speed toward the speed it wants, by no more than its quickness allows.
  // (So it cannot stop or turn instantly, and close to the hole the hole's pull can still win.)
  const wantedSpeedX = goX / length * way.speed;
  const wantedSpeedY = goY / length * way.speed;
  const mostChange = way.quickness * seconds;
  ufo.body.speedX += keepBetween(wantedSpeedX - ufo.body.speedX, -mostChange, mostChange);
  ufo.body.speedY += keepBetween(wantedSpeedY - ufo.body.speedY, -mostChange, mostChange);
}

// Picks a new spot to cruise toward when the old one has been reached or has
// been chased for long enough. The new spot is on the other half of the
// screen, so the UFO keeps crossing back and forth.
function chooseTarget(ufo: Ufo, view: View) {
  const reached = Math.hypot(ufo.body.x - ufo.targetX, ufo.body.y - ufo.targetY) < TARGET_REACHED;
  if (ufo.secondsUntilNewTarget > 0 && !reached) {
    return;
  }
  const width = view.right - view.left;
  const height = view.bottom - view.top;
  const onLeftHalf = ufo.body.x < width / 2;
  if (onLeftHalf) {
    ufo.targetX = width * (0.72 + Math.random() * 0.14);
  } else {
    ufo.targetX = width * (0.14 + Math.random() * 0.14);
  }
  ufo.targetY = view.top + height * (0.2 + Math.random() * 0.55);
  ufo.secondsUntilNewTarget = 4 + Math.random() * 4;
}

// Panics when the hole is close, and fires the boosters if there is fuel.
function reactToHole(ufo: Ufo, hole: BlackHole) {
  const distance = Math.hypot(ufo.body.x - hole.x, ufo.body.y - hole.y);
  ufo.panicking = distance < (ufo.panicking ? PANIC_ENDS : PANIC_STARTS);
  if (!ufo.panicking) {
    ufo.boosting = false;
  } else if (ufo.boosting) {
    ufo.boosting = ufo.fuel > 0;
  } else {
    ufo.boosting = ufo.fuel > FUEL_TO_START_BOOSTING;
  }
}

// Switches the tractor beam on now and then, runs it down, and cuts it off in a panic.
function runTractorBeam(ufo: Ufo, seconds: number, view: View) {
  if (ufo.panicking) {
    ufo.beamSecondsLeft = 0;
    return;
  }
  if (ufo.beamSecondsLeft > 0) {
    ufo.beamSecondsLeft -= seconds;
    return;
  }
  const { x, y } = ufo.body;
  const roomAtEdges = isNearView(x, y, view, -ROOM_AT_OTHER_EDGES);
  const roomBelow = y < view.bottom - ROOM_FOR_BEAM_BELOW;
  if (ufo.age > ufo.nextBeamAtAge && roomAtEdges && roomBelow) {
    ufo.beamSecondsLeft = BEAM_SECONDS;
    ufo.nextBeamAtAge = ufo.age + 9 + Math.random() * 6;
  }
}
