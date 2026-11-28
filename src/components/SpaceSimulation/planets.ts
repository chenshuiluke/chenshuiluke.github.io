// The planets, as far as the simulation is concerned.
//
// A planet on the page is an ordinary element (made by PixelPlanet.tsx and
// labelled data-planet). The simulation keeps a "body" for each one, which
// gravity moves, and then slides the element across the page to wherever its
// body has got to.
//
// In this file, top to bottom:
//   findPlanets          finds the planets on the page and sets them orbiting
//   measurePlanets       notes where the page's layout puts each one
//   movePlanetElements   slides each element to its body, stretched if the hole is near
//   tearPlanetApart      hands a planet over to torn-planet.ts
//   sendPlanetBack       flies a swallowed planet back in from off screen
//   resetPlanetElements  puts the elements back as the page had them
import { stretchNearHole } from "@/lib/black-hole";
import { startOrbiting } from "@/lib/gravity";
import type { PlanetKind } from "@/lib/pixel-planets";
import { isNearView, randomPointOutsideView } from "@/lib/screen";
import { tearPlanet } from "@/lib/torn-planet";
import { currentView, type Planet, type World } from "./world";

// The ball in a planet's picture is this wide, as a share of its element's
// width, measured from the centre to the edge. (The rest is room for its glow.)
const BALL_RADIUS_SHARE = 0.41;
// A planet's mass is its radius squared, divided by this. Smaller makes planets pull harder.
const MASS_DIVIDER = 10;
const MOST_TORN_PLANETS = 18; // No more than this many can be torn apart at once.
const RETURN_MARGIN = 140; // A returning planet starts this many pixels off screen...
const RETURN_SPEED = 65; // ...drifting toward the middle of the screen at this many pixels per second.
// An element that is torn or waiting to return is parked here, far off the page.
const PARKED_AT = -1000;

// The colour of the sparks each kind of planet throws off.
const SPARK_COLORS: Record<PlanetKind, string> = {
  gold: "#ffca62",
  jade: "#a8ef87",
  volcanic: "#ff784b",
  moon: "#c6b4ef",
  ocean: "#69d7de",
};

// Finds every planet on the page and sets them circling one another.
export function findPlanets(world: World) {
  const elements = world.scene.querySelectorAll<HTMLElement>("[data-planet]");
  world.planets = [];
  for (const element of elements) {
    const box = element.getBoundingClientRect();
    const radius = box.width * BALL_RADIUS_SHARE;
    const centreX = box.x + box.width / 2;
    const centreY = box.y + box.height / 2 + world.cameraY;
    const kind = element.dataset.planet as PlanetKind;
    world.planets.push({
      element,
      picture: element.querySelector<HTMLCanvasElement>("[data-planet-picture]"),
      body: { x: centreX, y: centreY, speedX: 0, speedY: 0, mass: radius ** 2 / MASS_DIVIDER },
      diameter: radius * 2,
      hideBeyond: Math.max(box.width, box.height) / 2 + 32,
      sparkColor: SPARK_COLORS[kind],
      homeX: centreX,
      homeY: centreY,
      shiftX: 0,
      shiftY: 0,
      isShown: true,
      isTorn: false,
      tornAt: 0,
      returnsIn: 0,
    });
  }
  startOrbiting(world.planets.map((planet) => planet.body));
}

// Notes where the page's layout puts each planet's element. The element has
// been slid away from there by us, so our own shift is subtracted back out.
export function measurePlanets(world: World) {
  for (const planet of world.planets) {
    const box = planet.element.getBoundingClientRect();
    planet.homeX = box.x + box.width / 2 - planet.shiftX;
    planet.homeY = box.y + box.height / 2 + world.cameraY - planet.shiftY;
  }
}

// Slides each planet's element to where its body is, and stretches it toward the hole if the hole is near.
export function movePlanetElements(world: World) {
  const view = currentView(world);
  for (const planet of world.planets) {
    const { element, body } = planet;
    const isInPlay = planet.returnsIn <= 0;
    const isGone = planet.isTorn || !isInPlay;
    const shouldShow = !isGone && isNearView(body.x, body.y, view, planet.hideBeyond);
    if (shouldShow !== planet.isShown) {
      element.style.visibility = shouldShow ? "" : "hidden";
    }
    // A planet that has just been hidden is moved one last time, to park it off the page.
    const needsMoving = shouldShow || planet.isShown;
    planet.isShown = shouldShow;
    if (!needsMoving) {
      continue;
    }

    planet.shiftX = (isGone ? PARKED_AT : body.x) - planet.homeX;
    planet.shiftY = (isGone ? PARKED_AT : body.y) - planet.homeY;
    element.style.translate = `${planet.shiftX}px ${planet.shiftY}px`;

    // Near the hole the planet is stretched toward it. In CSS: turn it so the
    // hole is to the right, stretch it sideways and squeeze it upright, then turn it back.
    const pull = stretchNearHole(body, world.hole, planet.diameter / 2);
    let transform = "";
    let opacity = "";
    if (pull.amount > 0) {
      opacity = String(pull.opacity);
      if (isInPlay) {
        transform = `rotate(${pull.angleDegrees}deg) scale(${pull.stretch}, ${pull.squeeze}) rotate(${-pull.angleDegrees}deg)`;
      }
    }
    // Writing a style the element already has would still cost the browser work, so check first.
    if (element.style.transform !== transform) {
      element.style.transform = transform;
    }
    if (element.style.opacity !== opacity) {
      element.style.opacity = opacity;
    }
  }
}

// Starts tearing a planet apart: from now on it is drawn as slices falling
// into the hole (see src/lib/torn-planet.ts) and its own element is hidden.
// Does nothing if its picture has not loaded yet, or too many planets are already torn.
export function tearPlanetApart(world: World, planet: Planet) {
  const pictureReady = planet.picture !== null && planet.picture.dataset.ready === "true";
  if (!planet.picture || !pictureReady || world.tornPlanets.length >= MOST_TORN_PLANETS) {
    return;
  }
  world.tornPlanets.push(tearPlanet(planet.body, world.hole, planet.diameter, planet.picture));
  planet.isTorn = true;
  planet.tornAt = world.now;
}

// Puts a planet just off a random edge of the screen, whole again, drifting back toward the middle.
export function sendPlanetBack(world: World, planet: Planet) {
  const view = currentView(world);
  const start = randomPointOutsideView(view, RETURN_MARGIN);
  const middleX = (view.left + view.right) / 2;
  const middleY = (view.top + view.bottom) / 2;
  const angle = Math.atan2(middleY - start.y, middleX - start.x);
  planet.body.x = start.x;
  planet.body.y = start.y;
  planet.body.speedX = Math.cos(angle) * RETURN_SPEED;
  planet.body.speedY = Math.sin(angle) * RETURN_SPEED;
  planet.isTorn = false;
}

// Removes everything the simulation wrote onto the planets' elements, leaving them where the page put them.
export function resetPlanetElements(world: World) {
  for (const planet of world.planets) {
    planet.element.style.translate = "";
    planet.element.style.visibility = "";
    planet.element.style.transform = "";
    planet.element.style.opacity = "";
  }
}
