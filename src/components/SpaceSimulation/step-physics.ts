// One step of the simulation: everything that moves, moves a tiny bit.
//
// stepPhysics is called 120 times for every second that passes (see frame()
// in SpaceSimulation.tsx). Each call moves the world forward by
// SECONDS_PER_STEP, in this order:
//
//   1. stepTornPlanets   slices of torn planets fall into the hole
//   2. stepPlanets       planets get torn apart near the hole, and swallowed ones come back
//   3. stepUfos          UFOs steer and fire
//   4. stepMissiles      missiles fly
//   5. pullAndSwallow    gravity moves planets, comets and UFOs; the hole eats what falls in
//   6. stepComets        comets leave trails and embers, and new ones are launched
//
// Nothing here draws anything. Drawing is in draw-space.ts and draw-black-hole.ts.
import { growBlackHole, passedThroughHole, pullTowardHole, stretchNearHole } from "@/lib/black-hole";
import { addSwallowedPiece, SECONDS_TO_FALL_IN } from "@/lib/black-hole-art";
import { endFlight, isFlying, launchComet, recordTrail, sparkColor, updateEmbers, type Comet } from "@/lib/comets";
import { moveBodies, SECONDS_PER_STEP, type Body } from "@/lib/gravity";
import { fireMissile, isMissileFinished, moveMissile } from "@/lib/missiles";
import { isNearView } from "@/lib/screen";
import { isTornPlanetGone, moveTornPlanet, SECONDS_TORN } from "@/lib/torn-planet";
import { copyUfoPicture } from "@/lib/ufo-art";
import { relaunchUfo, steerUfo, type Ufo } from "@/lib/ufos";
import { takePhoto } from "./avatar-camera";
import { sendPlanetBack, tearPlanetApart } from "./planets";
import { throwSparks } from "./sparks";
import { currentView, type Planet, type World } from "./world";

// ---- Planets ----
// How strongly the hole must be stretching a planet before it tears, from 0 (not at all) to 1 (at the hole's edge).
const TEARS_AT = 0.18;
const SECONDS_AWAY_AFTER_FADING = 3; // A torn planet that faded away without being swallowed comes back after this long.
const SECONDS_AWAY_AFTER_SWALLOWED = 6; // A swallowed one comes back after at least this long...
const EXTRA_SECONDS_AWAY = 4; // ...plus a random extra, up to this.

// ---- UFOs and missiles ----
const UFO_OLD_AGE = 24; // A UFO that has been about this many seconds leaves and a fresh one arrives.
const UFO_LOST_BEYOND = 350; // So does one that strays this many pixels off screen.
const MOST_MISSILES = 8;
// Shared by every UFO, so that two UFOs do not mean twice as many missiles.
const SECONDS_BETWEEN_MISSILES = 4;
const UFO_PIECES = 6; // A swallowed UFO circles the hole as this many strips.

// ---- Comets ----
const SECONDS_BEFORE_COMET_CAN_LEAVE = 2; // A new comet starts off screen, so it is not counted as "gone" straight away.
const COMET_GONE_ACROSS = 600; // A comet this many pixels past the side of the page has left...
const COMET_GONE_DOWN = 900; // ...or this many past the top or bottom.
const SECONDS_FOR_EMBERS_TO_DIE = 1.4; // After a flight ends, wait this long before launching the next.

// ---- Sparks ----
const SHEDS_SPARKS_AT = 0.15; // Something stretched this much by the hole throws off sparks.
const SECONDS_BETWEEN_SHEDDING = 0.035;

// ---- How much the hole's disk flares when it eats ----
const PLANET_MEAL = 1;
const SMALL_MEAL = 0.6;

export function stepPhysics(world: World) {
  stepTornPlanets(world);
  stepPlanets(world);
  stepUfos(world);
  stepMissiles(world);
  pullAndSwallow(world);
  stepComets(world);
}

// 1. Torn planets: move the slices, hand swallowed ones to the hole's ring, and forget what has gone.
function stepTornPlanets(world: World) {
  for (const torn of world.tornPlanets) {
    moveTornPlanet(torn, world.hole, SECONDS_PER_STEP);
    for (let column = 0; column < torn.slices.length; column++) {
      const slice = torn.slices[column];
      if (slice.swallowed && !slice.shownInRing) {
        slice.shownInRing = true;
        addSwallowedPiece(world.swallowedPieces, {
          picture: torn.picture,
          column,
          columns: torn.slices.length,
          swallowedAt: world.now,
          // It joins the ring on the side it fell in from.
          angle: torn.angleTowardHole + Math.PI,
        });
      }
    }
  }
  world.tornPlanets = world.tornPlanets.filter((torn) => !isTornPlanetGone(torn));
  world.swallowedPieces = world.swallowedPieces.filter((piece) => world.now - piece.swallowedAt < SECONDS_TO_FALL_IN);
}

// 2. Planets: tear apart the ones too close to the hole, and count down the ones waiting to come back.
function stepPlanets(world: World) {
  for (const planet of world.planets) {
    if (planet.returnsIn > 0) {
      planet.returnsIn -= SECONDS_PER_STEP;
      if (planet.returnsIn <= 0) {
        sendPlanetBack(world, planet);
      }
      continue;
    }
    if (planet.isTorn) {
      // Its slices have had their time. If the hole never swallowed it, it comes back anyway.
      if (world.now - planet.tornAt > SECONDS_TORN) {
        planet.returnsIn = SECONDS_AWAY_AFTER_FADING;
      }
      continue;
    }
    const pull = stretchNearHole(planet.body, world.hole, planet.diameter / 2);
    if (pull.amount > TEARS_AT) {
      tearPlanetApart(world, planet);
    }
  }
}

// 3. UFOs: wait to appear, steer, fire, and be replaced when old or lost.
function stepUfos(world: World) {
  const view = currentView(world);
  for (const ufo of world.ufos) {
    if (ufo.launchIn > 0) {
      ufo.launchIn -= SECONDS_PER_STEP;
      continue;
    }
    const isLost = !isNearView(ufo.body.x, ufo.body.y, view, UFO_LOST_BEYOND);
    if (ufo.age > UFO_OLD_AGE || isLost) {
      relaunchUfo(ufo, view);
      continue;
    }
    steerUfo(ufo, SECONDS_PER_STEP, view, world.hole);
    if (world.now >= world.nextMissileAt && world.missiles.length < MOST_MISSILES) {
      const missile = fireMissile(ufo, world.hole);
      if (missile) {
        world.missiles.push(missile);
        world.nextMissileAt = world.now + SECONDS_BETWEEN_MISSILES;
      }
    }
  }
}

// 4. Missiles: fly, and note the moment one hits the hole.
function stepMissiles(world: World) {
  for (const missile of world.missiles) {
    const justHit = moveMissile(missile, world.hole, SECONDS_PER_STEP);
    if (justHit) {
      world.missileHitAt = world.now;
    }
  }
  world.missiles = world.missiles.filter((missile) => !isMissileFinished(missile));
}

// 5. Gravity. Planets, comets and UFOs all pull on one another and are all
// pulled by the hole. Afterward, anything that fell into the hole is swallowed.
function pullAndSwallow(world: World) {
  const planets = world.planets.filter((planet) => planet.returnsIn <= 0);
  const comets = world.comets.filter((comet) => comet.launchIn <= 0 && isFlying(comet));
  const ufos = world.ufos.filter((ufo) => ufo.launchIn <= 0);
  const bodies: Body[] = [
    ...planets.map((planet) => planet.body),
    ...comets.map((comet) => comet.body),
    ...ufos.map((ufo) => ufo.body),
  ];

  // Remember where each body is before it moves, to tell afterward whether its path crossed the hole.
  const startedAt = new Map<Body, { x: number; y: number }>();
  for (const body of bodies) {
    startedAt.set(body, { x: body.x, y: body.y });
    pullTowardHole(body, world.hole, SECONDS_PER_STEP);
  }
  moveBodies(bodies, SECONDS_PER_STEP);

  for (const planet of planets) {
    if (fellIntoHole(world, planet.body, startedAt)) {
      feedHole(world, planet.body.mass, PLANET_MEAL);
      swallowPlanet(world, planet);
    }
  }
  for (const comet of comets) {
    if (fellIntoHole(world, comet.body, startedAt)) {
      feedHole(world, comet.body.mass, SMALL_MEAL);
      swallowComet(world, comet);
    }
  }
  for (const ufo of ufos) {
    if (fellIntoHole(world, ufo.body, startedAt)) {
      feedHole(world, ufo.body.mass, SMALL_MEAL);
      swallowUfo(world, ufo);
    }
  }
}

// Did this body's path during the step pass through the hole?
function fellIntoHole(world: World, body: Body, startedAt: Map<Body, { x: number; y: number }>) {
  const start = startedAt.get(body);
  if (!start) {
    return false;
  }
  return passedThroughHole(start.x, start.y, body, world.hole);
}

// What happens whenever the hole eats: it grows, its disk flares, and the avatar photographs it.
function feedHole(world: World, mass: number, mealSize: number) {
  growBlackHole(world.hole, mass);
  world.ateAt = world.now;
  world.mealSize = mealSize;
  takePhoto(world, world.hole.x, world.hole.y);
}

function swallowPlanet(world: World, planet: Planet) {
  throwSparks(world, planet.body, 18, planet.sparkColor);
  // A planet usually tears before it reaches the hole. If this one did not, tear it now, so its pieces are seen going in.
  if (!planet.isTorn) {
    tearPlanetApart(world, planet);
  }
  planet.returnsIn = SECONDS_AWAY_AFTER_SWALLOWED + Math.random() * EXTRA_SECONDS_AWAY;
}

function swallowComet(world: World, comet: Comet) {
  throwSparks(world, comet.body, 10, sparkColor(comet));
  endFlight(comet);
}

function swallowUfo(world: World, ufo: Ufo) {
  throwSparks(world, ufo.body, 8, "#ff9e60");
  // Strips of the UFO's own picture are sent circling into the hole.
  const picture = copyUfoPicture(world.ufoSheet, ufo);
  const angle = Math.atan2(ufo.body.y - world.hole.y, ufo.body.x - world.hole.x);
  for (let column = 0; column < UFO_PIECES; column++) {
    addSwallowedPiece(world.swallowedPieces, { picture, column, columns: UFO_PIECES, swallowedAt: world.now, angle });
  }
  relaunchUfo(ufo, currentView(world));
}

// 6. Comets: wait to launch, leave a trail, throw embers, leave the page, and be replaced.
function stepComets(world: World) {
  for (let i = 0; i < world.comets.length; i++) {
    const comet = world.comets[i];
    if (comet.launchIn > 0) {
      comet.launchIn -= SECONDS_PER_STEP;
      continue;
    }
    comet.age += SECONDS_PER_STEP;
    if (isFlying(comet)) {
      recordTrail(comet);
      const { x, y } = comet.body;
      const leftThePage = x < -COMET_GONE_ACROSS || x > world.canvas.width + COMET_GONE_ACROSS
        || y < -COMET_GONE_DOWN || y > world.pageHeight + COMET_GONE_DOWN;
      if (comet.age > SECONDS_BEFORE_COMET_CAN_LEAVE && leftThePage) {
        endFlight(comet);
      }
    }
    updateEmbers(comet);
    // Once the flight is over and the last embers have burnt out, send a new comet in its place.
    if (!isFlying(comet) && comet.age > comet.endedAt + SECONDS_FOR_EMBERS_TO_DIE) {
      world.comets[i] = launchNewComet(world, 0.7 + Math.random() * 1.8);
    }
  }
}

// Launches a comet from off screen, aimed near one of the planets. `launchIn` is how long it waits first.
export function launchNewComet(world: World, launchIn: number) {
  const planetBodies = world.planets.map((planet) => planet.body);
  return launchComet(currentView(world), planetBodies, launchIn, world.cosmosTheme);
}

// Planets and comets that the hole is stretching throw off sparks, a few
// times a second. Called once per frame from SpaceSimulation.tsx.
export function shedSparks(world: World) {
  if (world.now - world.sparksThrownAt <= SECONDS_BETWEEN_SHEDDING) {
    return;
  }
  world.sparksThrownAt = world.now;
  for (const planet of world.planets) {
    const pull = stretchNearHole(planet.body, world.hole, planet.diameter / 2);
    if (planet.isShown && pull.amount > SHEDS_SPARKS_AT) {
      throwSparks(world, planet.body, 2, planet.sparkColor);
    }
  }
  for (const comet of world.comets) {
    const flying = comet.launchIn <= 0 && isFlying(comet);
    if (flying && stretchNearHole(comet.body, world.hole, 0).amount > SHEDS_SPARKS_AT) {
      throwSparks(world, comet.body, 1, sparkColor(comet));
    }
  }
}
