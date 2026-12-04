// Draws everything on the big screen-sized picture: missiles, UFOs, comets,
// torn planets and sparks.
//
// This file only draws. It never changes where anything is: that is
// step-physics.ts. (The planets themselves are not drawn here either. They
// are page elements, moved by planets.ts. The black hole has a small picture
// of its own: see draw-black-hole.ts.)
import { stretchNearHole } from "@/lib/black-hole";
import { drawEmbers, drawFireball, isFlying } from "@/lib/comets";
import { drawMissile } from "@/lib/missiles";
import { isNearView } from "@/lib/screen";
import { drawChargeReticle, drawShockwaves } from "@/lib/shockwaves";
import { drawTornPlanet } from "@/lib/torn-planet";
import { drawUfo } from "@/lib/ufo-art";
import { drawSparks } from "./sparks";
import { currentView, type World } from "./world";

// A UFO is drawn if it is on screen or within this many pixels of it.
const UFO_DRAWING_MARGIN = 100;
// Embers are drawn this many times larger than the fireball's scale. Chosen by eye.
const EMBER_SCALE = 1.6;

// Runs every frame.
export function drawSpace(world: World) {
  const { context, canvas } = world;
  context.clearRect(0, 0, canvas.width, canvas.height);

  // Everything is stored as a position on the page. The picture covers only
  // the screen. Shifting the picture's drawing up by how far the page is
  // scrolled makes page positions land in the right place on it.
  context.save();
  context.translate(0, -world.cameraY);

  for (const missile of world.missiles) {
    drawMissile(context, missile, world.now);
  }
  drawUfos(world);
  drawComets(world);
  for (const torn of world.tornPlanets) {
    drawTornPlanet(context, torn, world.hole);
  }
  drawShockwaves(context, world.shockwaves);
  if (world.charge) {
    drawChargeReticle(context, world.charge, world.now, world.cosmosTheme);
  }
  drawSparks(world);

  context.restore();
}

function drawUfos(world: World) {
  const view = currentView(world);
  for (const ufo of world.ufos) {
    const hasAppeared = ufo.launchIn <= 0;
    if (hasAppeared && isNearView(ufo.body.x, ufo.body.y, view, UFO_DRAWING_MARGIN)) {
      drawUfo(world.context, world.ufoSheet, ufo, world.now);
    }
  }
}

// Each comet is a trail of embers with a fireball at its head.
function drawComets(world: World) {
  const view = currentView(world);
  for (const comet of world.comets) {
    if (comet.launchIn > 0) {
      continue;
    }
    drawEmbers(world.context, comet, world.cometScale * EMBER_SCALE, view);
    // A comet whose flight has ended has no fireball, only its last embers.
    if (isFlying(comet)) {
      // Near the hole, the fireball is stretched toward it.
      const pull = stretchNearHole(comet.body, world.hole, 0);
      drawFireball(world.context, comet, world.cometScale, pull);
    }
  }
}
