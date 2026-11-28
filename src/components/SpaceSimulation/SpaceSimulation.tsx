"use client";

import { useEffect, useRef } from "react";
import { avatarReaction } from "@/lib/avatar-reaction";
import {
  createTidalStream, crossedHorizon, drawAccretion, drawBlackHoleDamage, drawTidalStream, feedAccretion,
  growBlackHole, holeOnScreen, HOLE_HEIGHT, HOLE_PIXEL, HOLE_WIDTH, paintBlackHole, pullIntoHole, respawnPlanet,
  shadowRadius, START_RADIUS, stepAntimatter, stepTidalStream, textBulge, tidalShape,
  type AccretionShard, type AntimatterMissile, type BlackHole, type TidalStream,
} from "@/lib/black-hole";
import { createCometFlight, drawCometFire, drawFireball, recordCometTrail, type CometFlight } from "@/lib/comet-flight";
import { PHYSICS_STEP, seedOrbits, stepGravity, type GravityBody } from "@/lib/gravity";
import {
  createUfo, createUfoAtlas, drawAntimatter, drawUfo, fireAntimatter, steerUfo, UFO_HEIGHT, UFO_WIDTH,
  type Ufo,
} from "@/lib/ufos";
import styles from "./SpaceSimulation.module.css";

/*
 * Everything that moves in the space scene, driven by one animation loop:
 *
 *   black hole   follows the mouse, or wanders by itself on touch screens and when the mouse is idle;
 *                its disk flares when it swallows something
 *   planets      the page's [data-planet] elements, moved by gravity with CSS transforms
 *   comets       glowing fireballs with ember trails, drawn on the full-screen canvas
 *   UFOs         drawn on the canvas; they flee the black hole and shoot at it
 *   text         every [data-hole-text] span leans toward the black hole
 *   avatar       its eyes follow the black hole; it aims its camera at whatever it photographs
 *
 * Positions are page coordinates (pixels from the top of the page, not of the
 * screen), so scrolling only changes `cameraY`. Times are in seconds.
 *
 * Start reading at `frame()`: it lists everything that happens, in order.
 */

const COMETS = 5;
const PHONE_WIDTH = 540; // At or below this width: three smaller comets and one UFO.
const MOUSE_IDLE_SECONDS = 4; // A mouse that stays still this long lets the hole wander.
const WANDER_SPEED = 65; // Pixels per second.
const WANDER_RETARGET_SECONDS = 5;
const TORN_SECONDS = 4; // How long the remains of a torn planet last.
const MAX_TORN_BODIES = 18;
const MAX_DEBRIS = 160;
const DEBRIS_INTERVAL = 0.035; // Seconds between sparks from a body being stretched.
const MAX_MISSILES = 8;
const MISSILE_INTERVAL = 4; // Shared by every UFO, so more UFOs don't mean volleys.
// Photographing something steeply above or below him, the avatar leans his whole body too.
const LEAN_FROM = 25; // Degrees above or below eye level at which he starts to lean.
const STEEPEST_LEAN = 45; // How far he leans, in degrees, for something straight above or below.
const DEBRIS_COLORS: Record<string, string> = { gold: "#ffca62", jade: "#a8ef87", volcanic: "#ff784b", moon: "#c6b4ef" };

type Planet = {
  node: HTMLElement; // The [data-planet] element.
  texture: HTMLCanvasElement | null; // Its picture, copied when the planet is torn apart.
  body: GravityBody;
  diameter: number;
  cullRadius: number; // Further off screen than this, the element is hidden.
  debrisColor: string;
  anchorX: number; // Where the page layout puts the element's centre...
  anchorY: number;
  shiftX: number; // ...and the CSS translate that moves it from there to `body`.
  shiftY: number;
  visible: boolean;
  torn: boolean;
  tornAt: number;
  respawnIn: number; // Seconds until it flies back in. Zero or less while it is in play.
};

type Comet = {
  flight: CometFlight;
  launchIn: number; // Seconds until this flight starts.
};

// A word that leans toward the hole. x/y is its resting centre.
type TextPiece = { node: HTMLElement; x: number; y: number; shiftX: number; shiftY: number; scale: number; transform: string };
// A planet stretched into slices, with the snapshot of its picture.
type TornBody = { stream: TidalStream; image: HTMLCanvasElement };
type Debris = GravityBody & { life: number; color: string; size: number };
// One body gravity moves this step, where it started, and what it belongs to.
type Mover = { body: GravityBody; fromX: number; fromY: number; planet?: Planet; comet?: Comet; ufo?: Ufo };

const mover = (body: GravityBody, owner: { planet?: Planet; comet?: Comet; ufo?: Ufo }): Mover =>
  ({ body, fromX: body.x, fromY: body.y, ...owner });
// A flight has no end time until the comet escapes or is swallowed.
const isFlying = (comet: Comet) => comet.flight.duration === Infinity;
// The fireball disappears now; the embers it already left keep burning for a moment.
const endFlight = (comet: Comet) => { comet.flight.duration = comet.flight.age; };
const clearPlanetStyles = ({ node }: Planet) => {
  node.style.translate = ""; node.style.visibility = ""; node.style.transform = ""; node.style.opacity = "";
};

// Runs the simulation until the returned function is called.
function startSimulation(scene: HTMLElement, canvas: HTMLCanvasElement, holeCanvas: HTMLCanvasElement) {
  const context = canvas.getContext("2d");
  const holeContext = holeCanvas.getContext("2d");
  if (!context || !holeContext) return;
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
  const touchScreen = matchMedia("(hover: none), (pointer: coarse)");

  // ---- Clock ----
  let request = 0; // The scheduled animation frame.
  let lastFrameAt = 0; // Timestamp of the previous frame; zero right after a pause.
  let elapsed = 0; // Seconds the simulation has run.
  let unsimulated = 0; // Seconds of physics still owed. Physics runs in fixed steps.

  // ---- Camera and layout ----
  // Reading scrollY after transform writes forces a synchronous style flush.
  // Capture it in the scroll handler, never between animation-frame writes.
  let cameraY = scrollY;
  let worldHeight = 0;
  let layoutChanged = true; // Elements may have moved: measure them again.
  let textChanged = true; // Text was added or removed: find the [data-hole-text] spans again.

  // ---- Black hole ----
  const hole: BlackHole = { x: 0, y: 0, radius: START_RADIUS };
  let holeScreenX = document.documentElement.clientWidth * .65;
  let holeScreenY = innerHeight * .4;
  let mouseOnPage = false;
  let mouseMovedAt = 0;
  let wanderX = 0, wanderY = 0, wanderRetargetAt = 0;
  let shownRadius = START_RADIUS; // Eases toward hole.radius so growth looks smooth.
  let missileHitAt = -Infinity;
  // Whatever the hole eats makes its disk flare for a moment: bigger meals, brighter flares.
  let flaredAt = -Infinity, flareSize = 0;
  const holeImage = holeContext.createImageData(HOLE_WIDTH, HOLE_HEIGHT);
  // What the hole's small canvas currently shows, so it is only repainted on change.
  let paintedHoleFrame = -1, paintedDamageFrame = -1, paintedAccretionFrame = -1, paintedHoleSize = -1;

  // ---- Things in space ----
  let planets: Planet[] = [];
  let comets: Comet[] = [];
  let cometScale = 1; // Comets are drawn smaller on phones.
  let ufos: Ufo[] = [];
  let missiles: AntimatterMissile[] = [];
  let nextMissileAt = 0;
  let tornBodies: TornBody[] = [];
  let accretion: AccretionShard[] = []; // Bits of swallowed things circling the hole.
  const debris: Debris[] = [];
  let debrisAt = 0;
  let ufoAtlas: HTMLCanvasElement | null | undefined; // Every UFO sprite, made on first use.

  // ---- Page elements that react to the hole ----
  const avatar = scene.querySelector<HTMLElement>("[data-space-avatar]");
  const pupils = avatar?.querySelectorAll<SVGElement>("[data-avatar-pupil]");
  const cameraFlash = avatar?.querySelector<HTMLElement>("[data-avatar-flash]");
  const avatarPose = avatar?.querySelector<HTMLElement>("[data-avatar-pose]");
  const avatarBase = avatar?.querySelector<HTMLElement>("[data-aim-base]");
  const avatarAimed = avatar ? [...avatar.querySelectorAll<HTMLElement>("[data-aim-frame]")] : [];
  const avatarEyes = avatar?.querySelector<SVGElement>("svg");
  let facingRight = false; // The artwork faces left; he is mirrored to face right.
  let nextCandidPhotoAt = 6;
  let flashAt = Infinity; // When the photo he is lining up will be taken.
  let lowerCameraAt = Infinity; // When he turns back to face the front.
  let faceX = 0, faceY = 0, shownGaze = "";
  let textPieces: TextPiece[] = [];

  const newFlight = () =>
    createCometFlight(canvas.width, canvas.height, Math.random, cameraY, planets.map((planet) => planet.body));

  const restartUfo = (ufo: Ufo) => {
    Object.assign(ufo, createUfo((ufo.kind + 1) % 3, canvas.width, canvas.height, cameraY));
    ufo.delay = 4 + Math.random() * 3;
  };

  const restoreText = () => {
    for (const piece of textPieces) {
      piece.node.style.transform = "";
      piece.shiftX = piece.shiftY = 0; piece.scale = 1; piece.transform = "";
    }
  };

  // Pose the avatar. `aim` names one of the drawings of him with the camera
  // aimed up or down ("up-2" is the steepest), or null for the usual drawing.
  // In those drawings his head tips too, so the eyes drawn over it tip with it.
  // `lean` turns the whole of him, in degrees: positive leans back, to look up.
  const poseAvatar = (aim: string | null, headTilt: number, faceRight: boolean, lean = 0) => {
    facingRight = faceRight;
    // The mirroring is applied after the lean, so leaning back is always away from what he faces.
    if (avatarPose) avatarPose.style.transform = `${faceRight ? "scaleX(-1)" : ""} ${lean ? `rotate(${lean}deg)` : ""}`.trim();
    if (avatarBase) avatarBase.style.opacity = aim ? "0" : "";
    for (const picture of avatarAimed) picture.style.opacity = picture.dataset.aimFrame === aim ? "1" : "";
    if (avatarEyes) avatarEyes.style.transform = headTilt ? `rotate(${headTilt}deg)` : "";
  };

  // The avatar photographs something at (x, y) on the page: he turns to face
  // it, aims the camera up or down at it, and a moment later the flash fires.
  const takePhoto = (x: number, y: number) => {
    // How far above (+) or below (-) eye level the subject is, in degrees: 90 is straight overhead.
    const up = Math.atan2(faceY - y, Math.abs(x - faceX)) * 180 / Math.PI;
    // The drawings only turn the camera 10 or 20 degrees. For anything steeper
    // he leans back (or bends forward) as well, more the nearer it is to
    // straight above or below him.
    const steepness = Math.max(0, (Math.abs(up) - LEAN_FROM) / (90 - LEAN_FROM));
    const lean = Math.sign(up) * steepness * STEEPEST_LEAN;
    // In the drawings the head tips 0.3 of what the camera turns.
    if (up > 15) poseAvatar("up-2", 6, x > faceX, lean);
    else if (up > 5) poseAvatar("up-1", 3, x > faceX);
    else if (up < -15) poseAvatar("down-2", -6, x > faceX, lean);
    else if (up < -5) poseAvatar("down-1", -3, x > faceX);
    else poseAvatar(null, 0, x > faceX);
    flashAt = elapsed + 0.3;
    lowerCameraAt = elapsed + 2.2;
    nextCandidPhotoAt = elapsed + 9 + Math.random() * 8;
  };

  // Something worth a picture when nothing dramatic is happening: a planet,
  // UFO or comet that is on screen.
  const pickSubject = () => {
    const onScreen = ({ x, y }: GravityBody) => x > 0 && x < canvas.width && y > cameraY && y < cameraY + canvas.height;
    const subjects = [
      ...planets.filter((planet) => planet.visible).map((planet) => planet.body),
      ...ufos.filter((ufo) => ufo.delay <= 0).map((ufo) => ufo.body),
      ...comets.filter((comet) => comet.launchIn <= 0 && isFlying(comet)).map((comet) => comet.flight.body),
    ].filter(onScreen);
    return subjects[Math.floor(Math.random() * subjects.length)];
  };

  // Throw sparks off a body.
  const scatterDebris = (body: GravityBody, count: number, color: string) => {
    for (let i = 0; i < count && debris.length < MAX_DEBRIS; i++) {
      debris.push({
        x: body.x + (Math.random() - .5) * 22, y: body.y + (Math.random() - .5) * 22,
        vx: body.vx * .35 + (Math.random() - .5) * 100, vy: body.vy * .35 + (Math.random() - .5) * 100,
        mass: 0, life: .5 + Math.random() * .8, color: i % 3 ? color : "#ffe8ae", size: 2 + Math.random() * 3,
      });
    }
  };

  // Start stretching a planet into slices that fall into the hole.
  // Returns false if its picture hasn't loaded yet or too many are already torn.
  const tearApart = (body: GravityBody, picture: HTMLCanvasElement | null, diameter: number) => {
    if (picture?.dataset.ready !== "true" || tornBodies.length >= MAX_TORN_BODIES) return false;
    const image = document.createElement("canvas");
    image.width = image.height = 96;
    const paint = image.getContext("2d");
    if (!paint) return false;
    paint.imageSmoothingEnabled = false;
    paint.translate(image.width / 2, image.height / 2);
    // Undo the strip axis in the snapshot so terrain doesn't jump when it tears.
    paint.rotate(-Math.atan2(hole.y - body.y, hole.x - body.x));
    paint.drawImage(picture, -48, -48, 96, 96);
    tornBodies.push({ stream: createTidalStream(body, hole, diameter), image });
    return true;
  };

  // Rebuild everything from the page as it is now. Runs at start and when the page width changes.
  const resetWorld = () => {
    planets.forEach(clearPlanetStyles);
    debris.length = 0;
    tornBodies = [];
    accretion = [];
    paintedAccretionFrame = -1;
    missiles = [];
    missileHitAt = -Infinity;
    canvas.width = document.documentElement.clientWidth;
    canvas.height = innerHeight;
    worldHeight = scene.offsetHeight;
    const phone = canvas.width <= PHONE_WIDTH;
    ufos = Array.from({ length: phone ? 1 : 2 }, (_, i) => createUfo(i, canvas.width, canvas.height, cameraY));

    // Planets in the same [data-gravity-system] start out orbiting each other.
    const systems = new Map<Element, GravityBody[]>();
    planets = [...scene.querySelectorAll<HTMLElement>("[data-planet]")].map((node) => {
      const rect = node.getBoundingClientRect();
      const radius = rect.width * 0.41;
      const body = { x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 + cameraY, vx: 0, vy: 0, mass: radius ** 2 / 10 };
      const system = node.closest("[data-gravity-system]") ?? scene;
      systems.set(system, [...(systems.get(system) ?? []), body]);
      return {
        node, texture: node.querySelector<HTMLCanvasElement>("canvas"), body, diameter: radius * 2,
        cullRadius: Math.max(rect.width, rect.height) / 2 + 32,
        debrisColor: DEBRIS_COLORS[node.dataset.planet ?? ""] ?? "#69d7de",
        anchorX: body.x, anchorY: body.y, shiftX: 0, shiftY: 0, visible: true, torn: false, tornAt: 0, respawnIn: 0,
      };
    });
    for (const bodies of systems.values()) seedOrbits(bodies);

    cometScale = phone ? 0.75 : 1;
    comets = Array.from({ length: phone ? 3 : COMETS }, (_, i) => ({ flight: newFlight(), launchIn: i * 0.9 }));
    unsimulated = 0;
    layoutChanged = true;
  };

  // ---- One frame, in order ----

  const frame = (now: number) => {
    // A long pause between frames (a busy tab) counts as a tenth of a second at most.
    const dt = lastFrameAt ? Math.min(now - lastFrameAt, 100) / 1000 : 0;
    lastFrameAt = now;
    elapsed += dt;
    unsimulated += dt;
    const debrisDue = elapsed - debrisAt > DEBRIS_INTERVAL;
    if (debrisDue) debrisAt = elapsed;

    moveBlackHole(dt);
    while (unsimulated >= PHYSICS_STEP) {
      stepPhysics();
      unsimulated -= PHYSICS_STEP;
    }
    // Layout is stable between scroll/resize events: don't measure every element every frame.
    if (layoutChanged) measureLayout();
    bendText(dt);
    updateAvatar();
    placePlanets(debrisDue);

    // The full-screen canvas is drawn in page coordinates.
    context.clearRect(0, 0, canvas.width, canvas.height);
    context.save();
    context.translate(0, -cameraY);
    drawMissilesAndUfos();
    drawComets(debrisDue);
    drawTornBodies();
    drawDebris(dt);
    context.restore();

    drawBlackHole(dt);
    request = requestAnimationFrame(frame);
  };

  // Above zero while the hole steers itself: always on touch screens, and once
  // the mouse has left the page or stayed still for MOUSE_IDLE_SECONDS.
  const secondsWandering = () =>
    touchScreen.matches || !mouseOnPage ? 1 : elapsed - mouseMovedAt - MOUSE_IDLE_SECONDS;

  const moveBlackHole = (dt: number) => {
    const wandering = secondsWandering();
    if (wandering > 0) {
      if (elapsed >= wanderRetargetAt) {
        wanderX = canvas.width * (.15 + Math.random() * .7);
        wanderY = canvas.height * (.15 + Math.random() * .7);
        wanderRetargetAt = elapsed + WANDER_RETARGET_SECONDS;
      }
      const dx = wanderX - holeScreenX, dy = wanderY - holeScreenY;
      // Ease toward the target, capped at WANDER_SPEED, starting gently when the mouse goes idle.
      const step = Math.min(1 - Math.exp(-dt * .7), WANDER_SPEED * dt / (Math.hypot(dx, dy) || 1)) * Math.min(1, wandering);
      holeScreenX += dx * step;
      holeScreenY += dy * step;
    }
    hole.x = holeScreenX;
    hole.y = holeScreenY + cameraY;
  };

  // Advance the world by one fixed PHYSICS_STEP.
  const stepPhysics = () => {
    for (const { stream } of tornBodies) stepTidalStream(stream, hole, PHYSICS_STEP);

    for (const planet of planets) {
      // Remains that never reached the hole dissolve, and the planet comes back
      // later rather than snapping back into a sphere.
      if (planet.torn && planet.respawnIn <= 0 && elapsed - planet.tornAt > TORN_SECONDS) planet.respawnIn = 3;
      if (planet.respawnIn <= 0) continue;
      planet.respawnIn -= PHYSICS_STEP;
      if (planet.respawnIn <= 0) {
        respawnPlanet(planet.body, canvas.width, canvas.height, cameraY);
        planet.torn = false;
      }
    }

    const flying = comets.filter((comet) => comet.launchIn <= 0 && isFlying(comet));

    for (const ufo of ufos) {
      if (ufo.delay > 0) { ufo.delay -= PHYSICS_STEP; continue; }
      const { x, y } = ufo.body;
      const farAway = x < -350 || x > canvas.width + 350 || y < cameraY - 350 || y > cameraY + canvas.height + 350;
      if (ufo.age > 24 || farAway) { restartUfo(ufo); continue; }
      steerUfo(ufo, PHYSICS_STEP, canvas.width, canvas.height, cameraY, hole);
      if (elapsed >= nextMissileAt && missiles.length < MAX_MISSILES) {
        const missile = fireAntimatter(ufo, hole);
        if (missile) {
          missiles.push(missile);
          nextMissileAt = elapsed + MISSILE_INTERVAL;
        }
      }
    }
    for (const missile of missiles) if (stepAntimatter(missile, hole, PHYSICS_STEP)) missileHitAt = elapsed;
    missiles = missiles.filter((missile) => missile.age < (missile.hit ? .4 : 3));

    // Planets, comets and UFOs all pull on each other and on the hole.
    const movers = [
      ...planets.filter((planet) => planet.respawnIn <= 0).map((planet) => mover(planet.body, { planet })),
      ...flying.map((comet) => mover(comet.flight.body, { comet })),
      ...ufos.filter((ufo) => ufo.delay <= 0).map((ufo) => mover(ufo.body, { ufo })),
    ];
    const bodies = movers.map(({ body }) => body);
    for (const body of bodies) pullIntoHole(body, hole, PHYSICS_STEP);
    stepGravity(bodies, PHYSICS_STEP);
    for (const { body, fromX, fromY, planet, comet, ufo } of movers) {
      // Checked along the whole path of the step, so a fast body can't skip over the hole.
      if (!crossedHorizon(fromX, fromY, body, hole)) continue;
      growBlackHole(hole, body.mass);
      flaredAt = elapsed;
      flareSize = planet ? 1 : 0.6;
      takePhoto(hole.x, hole.y);
      if (planet) swallowPlanet(planet);
      else if (comet) swallowComet(comet);
      else if (ufo) swallowUfo(ufo);
    }

    for (const comet of comets) {
      if (comet.launchIn > 0) { comet.launchIn -= PHYSICS_STEP; continue; }
      const { flight } = comet;
      flight.age += PHYSICS_STEP;
      if (isFlying(comet)) {
        recordCometTrail(flight);
        const { x, y } = flight.body;
        // Escaped comets leave the simulation; captured comets keep orbiting.
        if (flight.age > 2 && (x < -600 || x > canvas.width + 600 || y < -900 || y > worldHeight + 900)) endFlight(comet);
      } else if (flight.age > flight.duration + 1.4) {
        // The last of the fire has burnt out: send this comet in again.
        comet.flight = newFlight();
        comet.launchIn = 0.7 + Math.random() * 1.8;
      }
    }
  };

  const swallowPlanet = (planet: Planet) => {
    scatterDebris(planet.body, 18, planet.debrisColor);
    if (!planet.torn) planet.torn = tearApart(planet.body, planet.texture, planet.diameter);
    planet.respawnIn = 6 + Math.random() * 4;
  };

  const swallowComet = (comet: Comet) => {
    scatterDebris(comet.flight.body, 10, `hsl(${comet.flight.hue} 100% 75%)`);
    endFlight(comet);
  };

  const swallowUfo = (ufo: Ufo) => {
    scatterDebris(ufo.body, 8, "#ff9e60");
    // Feed the UFO's own sprite, column by column, into the ring around the hole.
    if (ufoAtlas === undefined) ufoAtlas = createUfoAtlas();
    const sprite = document.createElement("canvas");
    sprite.width = UFO_WIDTH; sprite.height = UFO_HEIGHT;
    const paint = sprite.getContext("2d");
    if (ufoAtlas && paint) {
      paint.drawImage(ufoAtlas, (ufo.panic ? 8 : 0) * UFO_WIDTH, ufo.kind * UFO_HEIGHT, UFO_WIDTH, UFO_HEIGHT, 0, 0, UFO_WIDTH, UFO_HEIGHT);
      const angle = Math.atan2(ufo.body.y - hole.y, ufo.body.x - hole.x);
      for (let column = 0; column < 6; column++) feedAccretion(accretion, sprite, column, 6, elapsed, angle);
    }
    restartUfo(ufo);
  };

  // Find where the page puts each thing we move or watch. Our own transforms are subtracted back out.
  const measureLayout = () => {
    if (textChanged) {
      const known = new Map(textPieces.map((piece) => [piece.node, piece]));
      textPieces = [...scene.querySelectorAll<HTMLElement>("[data-hole-text]")].map((node) =>
        known.get(node) ?? { node, x: 0, y: 0, shiftX: 0, shiftY: 0, scale: 1, transform: "" });
      textChanged = false;
    }
    for (const piece of textPieces) {
      const rect = piece.node.getBoundingClientRect();
      piece.x = rect.x + rect.width / 2 - piece.shiftX;
      piece.y = rect.y + rect.height / 2 - piece.shiftY + cameraY;
    }
    if (avatar) {
      const rect = avatar.getBoundingClientRect();
      faceX = rect.x + rect.width * .49;
      faceY = rect.y + rect.height * .39 + cameraY;
    }
    for (const planet of planets) {
      const rect = planet.node.getBoundingClientRect();
      planet.anchorX = rect.x + rect.width / 2 - planet.shiftX;
      planet.anchorY = rect.y + rect.height / 2 + cameraY - planet.shiftY;
    }
    layoutChanged = false;
  };

  // Words near the hole lean toward it and swell slightly.
  const bendText = (dt: number) => {
    const easing = 1 - Math.exp(-dt * 12);
    for (const piece of textPieces) {
      const target = textBulge(hole, piece.x, piece.y);
      piece.shiftX += (target.x - piece.shiftX) * easing;
      piece.shiftY += (target.y - piece.shiftY) * easing;
      piece.scale += (target.scale - piece.scale) * easing;
      const atRest = Math.abs(piece.shiftX) + Math.abs(piece.shiftY) < .05 && piece.scale < 1.0005;
      const transform = atRest ? ""
        : `translate(${piece.shiftX.toFixed(2)}px, ${piece.shiftY.toFixed(2)}px) scale(${piece.scale.toFixed(3)})`;
      if (transform !== piece.transform) { piece.node.style.transform = transform; piece.transform = transform; }
    }
  };

  // The avatar's eyes follow the hole, and it looks worried when the hole gets close.
  const updateAvatar = () => {
    if (!avatar) return;
    // Now and then he photographs something that is just passing by.
    if (elapsed >= nextCandidPhotoAt) {
      const subject = pickSubject();
      if (subject) takePhoto(subject.x, subject.y);
      else nextCandidPhotoAt = elapsed + 2;
    }
    if (elapsed >= flashAt) {
      // The flash: a starburst at the lens that shrinks away in four steps.
      cameraFlash?.animate(
        [{ opacity: 1, transform: "scale(1.3)" }, { opacity: 0, transform: "scale(0.3)" }],
        { duration: 420, easing: "steps(4)" },
      );
      flashAt = Infinity;
    }
    if (elapsed >= lowerCameraAt) {
      poseAvatar(null, 0, false);
      lowerCameraAt = Infinity;
    }
    const reaction = avatarReaction(hole, faceX, faceY, avatar.dataset.holeMood === "worried");
    if (avatar.dataset.holeMood !== reaction.mood) avatar.dataset.holeMood = reaction.mood;
    // While he is mirrored, so are his eyes: look the other way to compensate.
    const gaze = `translate(${facingRight ? -reaction.x : reaction.x} ${reaction.y})`;
    if (gaze !== shownGaze) {
      pupils?.forEach((pupil) => pupil.setAttribute("transform", gaze));
      shownGaze = gaze;
    }
  };

  // Move each planet's element to its body, stretching it as the hole pulls on it.
  const placePlanets = (debrisDue: boolean) => {
    for (const planet of planets) {
      const { node, body } = planet;
      const inPlay = planet.respawnIn <= 0;
      const tide = tidalShape(body, hole, planet.diameter / 2);
      if (!planet.torn && inPlay && tide.amount > .18) {
        planet.torn = tearApart(body, planet.texture, planet.diameter);
        planet.tornAt = elapsed;
      }
      const gone = planet.torn || !inPlay;
      const r = planet.cullRadius;
      const onScreen = body.x > -r && body.x < canvas.width + r && body.y > cameraY - r && body.y < cameraY + canvas.height + r;
      const visible = !gone && onScreen;
      if (visible !== planet.visible) node.style.visibility = visible ? "" : "hidden";
      // A planet that just became hidden is moved once more, so that it is
      // parked off screen and its texture stops animating.
      const move = visible || planet.visible;
      planet.visible = visible;
      if (!move) continue;
      planet.shiftX = (gone ? -1000 : body.x) - planet.anchorX;
      planet.shiftY = (gone ? -1000 : body.y) - planet.anchorY;
      node.style.translate = `${planet.shiftX}px ${planet.shiftY}px`;
      const transform = tide.amount > 0 && inPlay
        ? `rotate(${tide.angle}deg) scale(${tide.stretch}, ${tide.squeeze}) rotate(${-tide.angle}deg)` : "";
      const opacity = tide.amount > 0 ? String(tide.opacity) : "";
      if (node.style.transform !== transform) node.style.transform = transform;
      if (node.style.opacity !== opacity) node.style.opacity = opacity;
      if (visible && tide.amount > .15 && debrisDue) scatterDebris(body, 2, planet.debrisColor);
    }
  };

  const drawMissilesAndUfos = () => {
    for (const missile of missiles) drawAntimatter(context, missile, elapsed);
    for (const ufo of ufos) {
      const { x, y } = ufo.body;
      const onScreen = x > -100 && x < canvas.width + 100 && y > cameraY - 100 && y < cameraY + canvas.height + 100;
      if (ufo.delay > 0 || !onScreen) continue;
      if (ufoAtlas === undefined) ufoAtlas = createUfoAtlas();
      if (ufoAtlas) drawUfo(context, ufoAtlas, ufo, elapsed);
    }
  };

  // Each comet is a trail of embers with a fireball at its head.
  const drawComets = (debrisDue: boolean) => {
    const viewport = { top: cameraY, bottom: cameraY + canvas.height, left: 0, right: canvas.width };
    for (const comet of comets) {
      const { flight } = comet;
      if (comet.launchIn > 0) continue;
      drawCometFire(context, flight, flight.age, cometScale * 1.6, viewport);
      if (!isFlying(comet)) continue;
      // The hole stretches a nearby fireball toward itself and pulls sparks off it.
      const tide = tidalShape(flight.body, hole);
      drawFireball(context, flight, cometScale, tide);
      if (tide.amount > .15 && debrisDue) scatterDebris(flight.body, 1, `hsl(${flight.hue} 100% 75%)`);
    }
  };

  const drawTornBodies = () => {
    accretion = accretion.filter((shard) => elapsed - shard.born < 5);
    // Each slice that reaches the hole is handed to the ring around it, once.
    for (const { stream, image } of tornBodies) {
      stream.fragments.forEach((fragment, column) => {
        if (!fragment.swallowed || fragment.accreted) return;
        fragment.accreted = true;
        feedAccretion(accretion, image, column, stream.fragments.length, elapsed, stream.angle + Math.PI);
      });
    }
    tornBodies = tornBodies.filter(({ stream }) =>
      stream.age < TORN_SECONDS && stream.fragments.some((fragment) => !fragment.swallowed));
    for (const { stream, image } of tornBodies) drawTidalStream(context, image, stream, hole);
  };

  // Move, draw and expire the sparks. Survivors are packed to the front of the array.
  const drawDebris = (dt: number) => {
    let alive = 0;
    for (const spark of debris) {
      spark.life -= dt;
      const fromX = spark.x, fromY = spark.y;
      pullIntoHole(spark, hole, dt);
      spark.x += spark.vx * dt;
      spark.y += spark.vy * dt;
      if (spark.life <= 0 || crossedHorizon(fromX, fromY, spark, hole)) continue;
      debris[alive++] = spark;
      // Light climbing out of the hole's pull loses energy: sparks close to it go red, then dark.
      const depth = Math.max(0, 1 - (Math.hypot(spark.x - hole.x, spark.y - hole.y) - hole.radius) / 70);
      context.globalAlpha = Math.min(1, spark.life * 2) * (1 - depth * 0.75);
      context.fillStyle = depth > 0.6 ? "#a3201e" : depth > 0.3 ? "#ff6a3a" : spark.color;
      const size = Math.round(spark.size);
      context.fillRect(Math.round(spark.x), Math.round(spark.y), size, size);
    }
    debris.length = alive;
  };

  // The hole is its own small canvas, moved with a CSS transform.
  const drawBlackHole = (dt: number) => {
    // While the mouse drives the hole, CSS hides the cursor and lifts the hole above the text.
    const mouseDriven = String(!touchScreen.matches && secondsWandering() <= 0);
    if (scene.dataset.blackHoleActive !== mouseDriven) scene.dataset.blackHoleActive = mouseDriven;
    holeCanvas.style.opacity = "1";

    // A missile hit shakes the hole briefly.
    const sinceHit = elapsed - missileHitAt;
    const recoil = Math.max(0, 1 - sinceHit / .45);
    const kickX = recoil > 0 ? Math.round(Math.sin(sinceHit * 45) * recoil * 5) : 0;
    const kickY = recoil > 0 ? Math.round(Math.cos(sinceHit * 36) * recoil * 3) : 0;
    // The canvas is centred on the hole: half its on-screen size up and to the left.
    const left = Math.round(holeScreenX) - HOLE_WIDTH * HOLE_PIXEL / 2 + kickX;
    const top = Math.round(holeScreenY) - HOLE_HEIGHT * HOLE_PIXEL / 2 + kickY;
    holeCanvas.style.transform = `translate3d(${left}px, ${top}px, 0)`;

    shownRadius += (hole.radius - shownRadius) * (1 - Math.exp(-dt * 7));
    const shadow = shadowRadius(shownRadius);
    // Tell the sky where the hole is, so everything behind it is bent around it.
    holeOnScreen.x = holeScreenX;
    holeOnScreen.y = holeScreenY;
    holeOnScreen.shadow = shadow * HOLE_PIXEL;
    holeOnScreen.ring = shadow * HOLE_PIXEL * 1.8;

    // The flare after a meal fades over about a second, quickly at first.
    const sinceMeal = elapsed - flaredAt;
    const flare = sinceMeal < 1.1 ? flareSize * (1 - sinceMeal / 1.1) ** 1.5 : 0;

    // Repaint only when the picture would differ: a new step of the swirl or
    // the flare, a quarter-pixel of growth, or something flashing or circling on top.
    const holeFrame = flare > 0 ? 100 + Math.floor(sinceMeal * 24) : Math.floor(elapsed * 12) % 16;
    const holeSize = Math.round(shadow * 4);
    const damageFrame = sinceHit < .7 ? Math.floor(sinceHit * 18) : -1;
    const accretionFrame = accretion.length ? Math.floor(elapsed * 30) : -1;
    if (holeFrame === paintedHoleFrame && holeSize === paintedHoleSize && damageFrame === paintedDamageFrame && accretionFrame === paintedAccretionFrame) return;
    paintBlackHole(holeImage.data, shadow, (Math.floor(elapsed * 12) % 16) / 16, flare);
    holeContext.putImageData(holeImage, 0, 0);
    drawAccretion(holeContext, accretion, elapsed, shadow);
    drawBlackHoleDamage(holeContext, sinceHit, shadow);
    paintedHoleFrame = holeFrame; paintedHoleSize = holeSize; paintedDamageFrame = damageFrame; paintedAccretionFrame = accretionFrame;
  };

  // ---- Starting, pausing and reacting to the browser ----

  // The loop only runs while the tab is visible and the visitor allows motion.
  const pauseOrResume = () => {
    cancelAnimationFrame(request);
    lastFrameAt = 0;
    if (document.hidden || reducedMotion.matches) {
      mouseOnPage = false;
      holeOnScreen.ring = 0;
      holeCanvas.style.opacity = "0";
      delete scene.dataset.blackHoleActive;
      if (avatar) delete avatar.dataset.holeMood;
      poseAvatar(null, 0, false);
      restoreText();
      return;
    }
    request = requestAnimationFrame(frame);
  };
  const motionPreferenceChanged = () => { resetWorld(); pauseOrResume(); };
  const resized = () => {
    // Mobile browser chrome changes height while scrolling: don't restart the universe.
    if (canvas.width !== document.documentElement.clientWidth) resetWorld();
    canvas.height = innerHeight;
    if (touchScreen.matches) {
      holeScreenX = Math.max(canvas.width * .15, Math.min(canvas.width * .85, holeScreenX));
      holeScreenY = Math.max(canvas.height * .15, Math.min(canvas.height * .85, holeScreenY));
      wanderRetargetAt = 0;
    }
    layoutChanged = true;
  };
  const scrolled = () => { cameraY = scrollY; layoutChanged = true; };
  const mouseMoved = (event: PointerEvent) => {
    if (event.pointerType !== "mouse" || reducedMotion.matches) return;
    holeScreenX = event.clientX; holeScreenY = event.clientY;
    mouseOnPage = true;
    mouseMovedAt = elapsed;
    wanderRetargetAt = 0;
  };
  const mouseLeft = () => { mouseOnPage = false; wanderRetargetAt = 0; delete scene.dataset.blackHoleActive; };
  // A pointerout with no relatedTarget means the pointer left the window.
  const pointerOut = (event: PointerEvent) => { if (!touchScreen.matches && !event.relatedTarget) mouseLeft(); };
  const layoutMayHaveChanged = () => { layoutChanged = true; };
  const sceneObserver = new ResizeObserver(() => { layoutChanged = true; worldHeight = scene.offsetHeight; });
  const textObserver = new MutationObserver(() => { textChanged = true; layoutChanged = true; });

  resetWorld();
  pauseOrResume();
  sceneObserver.observe(scene);
  textObserver.observe(scene, { childList: true, subtree: true, characterData: true });
  scene.addEventListener("animationend", layoutMayHaveChanged);
  document.fonts?.addEventListener("loadingdone", layoutMayHaveChanged);
  document.addEventListener("visibilitychange", pauseOrResume);
  reducedMotion.addEventListener("change", motionPreferenceChanged);
  window.addEventListener("pointermove", mouseMoved, { passive: true });
  window.addEventListener("pointerout", pointerOut);
  window.addEventListener("blur", mouseLeft);
  window.addEventListener("resize", resized);
  window.addEventListener("scroll", scrolled, { passive: true });

  return () => {
    cancelAnimationFrame(request);
    sceneObserver.disconnect();
    textObserver.disconnect();
    scene.removeEventListener("animationend", layoutMayHaveChanged);
    document.fonts?.removeEventListener("loadingdone", layoutMayHaveChanged);
    document.removeEventListener("visibilitychange", pauseOrResume);
    reducedMotion.removeEventListener("change", motionPreferenceChanged);
    window.removeEventListener("pointermove", mouseMoved);
    window.removeEventListener("pointerout", pointerOut);
    window.removeEventListener("blur", mouseLeft);
    window.removeEventListener("resize", resized);
    window.removeEventListener("scroll", scrolled);
    restoreText();
    holeOnScreen.ring = 0;
    planets.forEach(clearPlanetStyles);
    delete scene.dataset.blackHoleActive;
    if (avatar) delete avatar.dataset.holeMood;
    poseAvatar(null, 0, false);
  };
}

export function SpaceSimulation() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const holeRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const holeCanvas = holeRef.current;
    const scene = canvas?.closest<HTMLElement>("[data-space-scene]");
    if (!canvas || !holeCanvas || !scene) return;
    return startSimulation(scene, canvas, holeCanvas);
  }, []);

  return (
    <>
      {/* Full-screen: comets, UFOs, missiles, sparks and torn planets. */}
      <canvas ref={canvasRef} className={styles.space} aria-hidden="true" />
      {/* The black hole, on a small canvas of its own that follows it around. */}
      <canvas ref={holeRef} width={HOLE_WIDTH} height={HOLE_HEIGHT} className={styles.blackHole} data-black-hole aria-hidden="true" />
    </>
  );
}
