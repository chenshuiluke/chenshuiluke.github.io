// Handles Hold-to-Charge Singularity Nova, quick-click Gravity Shockwaves,
// and Observatory Command Deck actions ("overdrive", "summon-ufo", "meteor-shower").
import { emitObservatorySfx, type ObservatoryCommand } from "@/lib/cosmos-theme";
import { isFlying } from "@/lib/comets";
import {
  addShockwave, createNovaShockwave, createShockwave, NOVA_HOLD_SECONDS,
  novaAccentColor, shockwaveSparkColor,
} from "@/lib/shockwaves";
import { CREWS, createUfo } from "@/lib/ufos";
import { throwSparks } from "./sparks";
import { currentView, type World } from "./world";

const INTERACTIVE_SELECTOR =
  'a, button, input, textarea, select, summary, label, pre, code, [role="button"], [data-interactive], [data-constellation-hit], .pixel-panel';
const SPACE_IGNORE_SELECTOR =
  'input, textarea, select, [contenteditable], [contenteditable="true"], a, button, [role="button"], summary';
const MAX_PATROL_UFOS = 4;

function isSpacebar(event: KeyboardEvent) {
  return event.code === "Space" || event.key === " ";
}

function isHomeRoute() {
  const path = window.location.pathname;
  return path === "/" || path === "/index.html";
}

function isInteractiveFocus(target: EventTarget | null) {
  if (target instanceof Element && target.closest(SPACE_IGNORE_SELECTOR)) {
    return true;
  }
  const active = document.activeElement;
  return active instanceof Element && Boolean(active.closest(SPACE_IGNORE_SELECTOR));
}

export function handleSpaceKeyDown(world: World, event: KeyboardEvent) {
  if (!isSpacebar(event) || !isHomeRoute() || world.wantsLessMotion.matches) {
    return;
  }
  if (event.ctrlKey || event.metaKey || event.altKey) {
    return;
  }
  if (document.querySelector('[role="dialog"]') || isInteractiveFocus(event.target)) {
    return;
  }
  event.preventDefault();
  if (event.repeat || world.charge) {
    return;
  }
  const x = world.mouseOnPage ? world.holeScreenX : world.canvas.width * 0.5;
  const y = (world.mouseOnPage ? world.holeScreenY : world.canvas.height * 0.42) + world.cameraY;
  world.charge = { x, y, heldSeconds: 0, lastPullSparkAt: world.now };
}

export function handleSpaceKeyUp(world: World, event: KeyboardEvent) {
  if (!isSpacebar(event) || !world.charge) {
    return;
  }
  event.preventDefault();
  releaseSpaceCharge(world);
}

export function startSpaceCharge(world: World, event: PointerEvent) {
  if (event.button !== 0 || world.wantsLessMotion.matches) {
    return;
  }
  const target = event.target instanceof Element ? event.target : null;
  if (!target || target.closest(INTERACTIVE_SELECTOR)) {
    return;
  }
  world.charge = {
    x: event.clientX,
    y: event.clientY + world.cameraY,
    heldSeconds: 0,
    lastPullSparkAt: world.now,
  };
}

export function updateSpaceCharge(world: World, secondsPassed: number) {
  const charge = world.charge;
  if (!charge) {
    return;
  }
  charge.heldSeconds += secondsPassed;
  if (charge.heldSeconds < 0.14) {
    return;
  }
  // Gently suck nearby sparks inward toward the charging singularity.
  for (const spark of world.sparks) {
    const gapX = charge.x - spark.x;
    const gapY = charge.y - spark.y;
    const distance = Math.hypot(gapX, gapY);
    if (distance > 12 && distance < 220) {
      const pull = 360 * secondsPassed / distance;
      spark.speedX += gapX * pull;
      spark.speedY += gapY * pull;
    }
  }
  // Spawn subtle inward-rushing ambient stardust sparks while charging.
  if (world.now - charge.lastPullSparkAt >= 0.055) {
    charge.lastPullSparkAt = world.now;
    const angle = Math.random() * Math.PI * 2;
    const distance = 68 + Math.random() * 44;
    const source = {
      x: charge.x + Math.cos(angle) * distance,
      y: charge.y + Math.sin(angle) * distance,
      speedX: -Math.cos(angle) * 210,
      speedY: -Math.sin(angle) * 210,
      mass: 0,
    };
    throwSparks(world, source, 2, shockwaveSparkColor(world.cosmosTheme));
  }
}

export function releaseSpaceCharge(world: World) {
  const charge = world.charge;
  if (!charge) {
    return;
  }
  world.charge = null;
  if (charge.heldSeconds >= NOVA_HOLD_SECONDS) {
    unleashSuperNova(world, charge.x, charge.y);
    return;
  }
  addShockwave(world.shockwaves, createShockwave(charge.x, charge.y, world.cosmosTheme));
  const epicenter = { x: charge.x, y: charge.y, speedX: 0, speedY: 0, mass: 0 };
  throwSparks(world, epicenter, 16, shockwaveSparkColor(world.cosmosTheme));
  world.ateAt = world.now;
  world.mealSize = Math.max(world.mealSize, 0.55);
  emitObservatorySfx("shockwave");
}

function unleashSuperNova(world: World, x: number, y: number) {
  addShockwave(world.shockwaves, createNovaShockwave(x, y, world.cosmosTheme));
  const primary = shockwaveSparkColor(world.cosmosTheme);
  const accent = novaAccentColor(world.cosmosTheme);
  // Burst 32 radial embers outward in a crisp expanding ring.
  for (let i = 0; i < 32; i++) {
    const angle = (i / 32) * Math.PI * 2;
    const speed = 170 + (i % 3) * 65;
    const sparkSource = {
      x,
      y,
      speedX: Math.cos(angle) * speed * 2.4,
      speedY: Math.sin(angle) * speed * 2.4,
      mass: 0,
    };
    throwSparks(world, sparkSource, 1, i % 2 === 0 ? primary : accent);
  }
  // Nudge nearby flying comets outward with a playful radial impulse.
  for (const comet of world.comets) {
    if (comet.launchIn > 0 || !isFlying(comet)) {
      continue;
    }
    const gapX = comet.body.x - x;
    const gapY = comet.body.y - y;
    const distance = Math.hypot(gapX, gapY);
    if (distance > 1 && distance < 320) {
      const push = (1 - distance / 320) * 180;
      comet.body.speedX += (gapX / distance) * push;
      comet.body.speedY += (gapY / distance) * push;
    }
  }
  world.ateAt = world.now;
  world.mealSize = 1;
  emitObservatorySfx("nova");
}

export function handleObservatoryCommand(world: World, action: ObservatoryCommand) {
  if (world.wantsLessMotion.matches) {
    return;
  }
  if (action === "overdrive") {
    world.overdriveUntil = world.now + 8;
    world.ateAt = world.now;
    world.mealSize = 1;
    const holeBody = { x: world.hole.x, y: world.hole.y, speedX: 0, speedY: 0, mass: 0 };
    throwSparks(world, holeBody, 24, novaAccentColor(world.cosmosTheme));
    emitObservatorySfx("overdrive");
  } else if (action === "summon-ufo") {
    summonFriendlyUfo(world);
  }
}

function summonFriendlyUfo(world: World) {
  const view = currentView(world);
  const height = view.bottom - view.top;
  const freshUfo = createUfo(world.ufos.length, view);
  freshUfo.crew = Math.floor(Math.random() * CREWS);
  freshUfo.launchIn = 0;
  freshUfo.age = 0;
  freshUfo.body.y = view.top + height * (0.24 + Math.random() * 0.44);
  if (world.ufos.length >= MAX_PATROL_UFOS) {
    world.ufos.shift();
  }
  world.ufos.push(freshUfo);
  emitObservatorySfx("planet");
}
