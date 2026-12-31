// The avatar: his eyes, his mood, and his camera.
//
//   - His eyes follow the black hole, and he looks worried when it gets close.
//   - Whenever the hole swallows something, he photographs it. Now and then
//     he also photographs a planet, comet or UFO that is just passing by.
//   - To take a photo he turns to face the subject, aims the camera up or
//     down at it, and a moment later the flash fires. Then he turns back.
//
// He "aims" by swapping his usual picture for one of four drawings of him
// with the camera tilted (see src/components/Avatar/aim-poses.ts). The
// steepest of those tilts the camera 20 degrees. For anything much higher or
// lower than that, his whole body leans back or forward as well.
//
// In this file, top to bottom:
//   findAvatar      finds his parts on the page
//   measureAvatar   notes where his face is
//   takePhoto       turn, aim, and set the flash going
//   updateAvatar    runs every frame: photos, flash, eyes and mood
//   restAvatar      puts him back to normal
import { AIM_POSES, type AimPose } from "@/components/Avatar/aim-poses";
import { isFlying } from "@/lib/comets";
import type { Body } from "@/lib/gravity";
import { isNearView, PHONE_WIDTH } from "@/lib/screen";
import { currentView, type AvatarParts, type World } from "./world";

// His face is this far across and down his picture, as a share of its size.
const FACE_ACROSS = 0.49;
const FACE_DOWN = 0.39;

// ---- Timing of a photo ----
const SECONDS_TO_AIM = 0.3; // From turning toward the subject to the flash.
const SECONDS_HOLDING_POSE = 2.2; // From turning toward the subject to turning back.
const SECONDS_BETWEEN_CANDID_PHOTOS = 9; // At least this long between photos of passing things...
const EXTRA_SECONDS_BETWEEN_CANDID_PHOTOS = 8; // ...plus a random extra, up to this.
const SECONDS_BEFORE_LOOKING_AGAIN = 2; // If there was nothing to photograph, look again after this long.

// ---- Leaning ----
// He starts to lean once the subject is this many degrees above or below eye level...
const LEAN_STARTS_AT = 25;
// ...and leans this many degrees for something straight above or below him (90 degrees).
const STEEPEST_LEAN = 45;

// ---- Eyes and mood ----
// The pupils turn fully toward the hole once it is this many pixels away. Nearer than that they ease back to centre.
const FULL_GAZE_DISTANCE = 100;
// How far the pupils can move, in the units of the avatar's 1254-unit-wide drawing.
const GAZE_ACROSS = 18;
const GAZE_DOWN = 12;
// He becomes worried when the hole comes this close (a bigger hole worries him from further off)...
const WORRY_STARTS = 125; // pixels
// ...and stays worried until it is this far away. The gap stops him flickering between the two.
const WORRY_ENDS = 160; // pixels
const WORRY_PER_HOLE_RADIUS = 1.5;

// Finds the avatar's parts on the page. Leaves world.avatar as null on pages without him.
export function findAvatar(world: World) {
  world.avatar = null;
  const whole = world.scene.querySelector<HTMLElement>("[data-space-avatar]");
  if (!whole) {
    return;
  }
  const pose = whole.querySelector<HTMLElement>("[data-avatar-pose]");
  const usualPicture = whole.querySelector<HTMLElement>("[data-aim-base]");
  const eyes = whole.querySelector<SVGElement>("[data-avatar-eyes]");
  const flash = whole.querySelector<HTMLElement>("[data-avatar-flash]");
  if (!pose || !usualPicture || !eyes || !flash) {
    return;
  }
  const parts: AvatarParts = {
    whole,
    pose,
    usualPicture,
    aimedPictures: [...whole.querySelectorAll<HTMLElement>("[data-aim-frame]")],
    eyes,
    pupils: [...whole.querySelectorAll<SVGElement>("[data-avatar-pupil]")],
    flash,
  };
  world.avatar = parts;
}

// Notes where his face is on the page.
export function measureAvatar(world: World) {
  if (!world.avatar) {
    return;
  }
  const box = world.avatar.whole.getBoundingClientRect();
  world.faceX = box.x + box.width * FACE_ACROSS;
  world.faceY = box.y + box.height * FACE_DOWN + world.cameraY;
}

// Shows him in a pose.
//   aim         which aiming picture to show, or null for the usual one
//   faceRight   flip him to face right (his pictures all face left)
//   leanDegrees lean his whole body: above zero leans back, to look up
function poseAvatar(world: World, aim: AimPose | null, faceRight: boolean, leanDegrees: number) {
  const avatar = world.avatar;
  if (!avatar) {
    return;
  }
  world.isFacingRight = faceRight;

  // CSS applies the right-hand item first: lean, then flip. Leaning before
  // flipping means "back" is always away from whatever he is facing.
  let transform = "";
  if (faceRight) {
    transform += "scaleX(-1) ";
  }
  if (leanDegrees !== 0) {
    transform += `rotate(${leanDegrees}deg)`;
  }
  avatar.pose.style.transform = transform.trim();

  // The usual picture is hidden while an aimed one is shown. (An empty
  // string means "no special style", which the CSS makes hidden for the aimed pictures.)
  avatar.usualPicture.style.opacity = aim ? "0" : "";
  for (const picture of avatar.aimedPictures) {
    const isTheOne = aim !== null && picture.dataset.aimFrame === aim.name;
    picture.style.opacity = isTheOne ? "1" : "";
  }
  // In the aimed pictures his head is tipped, so the eyes drawn over it are tipped to match.
  avatar.eyes.style.transform = aim ? `rotate(${aim.headDegrees}deg)` : "";
}

// Chooses the aiming picture for a subject `degreesUp` above eye level
// (below it, if negative): the one whose camera angle is nearest, or null
// (the usual picture) if the subject is nearly level with him.
function aimFor(degreesUp: number) {
  let best: AimPose | null = null;
  let smallestMiss = Math.abs(degreesUp); // How far off the usual, level picture would be.
  for (const pose of AIM_POSES) {
    const miss = Math.abs(degreesUp - pose.cameraDegrees);
    if (miss < smallestMiss) {
      best = pose;
      smallestMiss = miss;
    }
  }
  return best;
}

// Keep the pose upright on phones, including in landscape. Taps still work in Avatar.tsx.
function canAutoShoot(world: World) {
  return world.canvas.width > PHONE_WIDTH && !world.isTouchScreen.matches;
}

// He photographs something at (x, y) on the page.
export function takePhoto(world: World, x: number, y: number) {
  if (!canAutoShoot(world)) {
    return;
  }
  // How far above (+) or below (-) eye level the subject is, in degrees. 90 is straight overhead.
  const height = world.faceY - y;
  const distanceAcross = Math.abs(x - world.faceX);
  const degreesUp = Math.atan2(height, distanceAcross) * 180 / Math.PI;

  // 0 until the subject is LEAN_STARTS_AT degrees up or down, rising to 1 at 90 degrees.
  const steepness = Math.max(0, (Math.abs(degreesUp) - LEAN_STARTS_AT) / (90 - LEAN_STARTS_AT));
  const leanDegrees = Math.sign(degreesUp) * steepness * STEEPEST_LEAN;

  const subjectIsOnRight = x > world.faceX;
  poseAvatar(world, aimFor(degreesUp), subjectIsOnRight, leanDegrees);
  world.flashAt = world.now + SECONDS_TO_AIM;
  world.lowerCameraAt = world.now + SECONDS_HOLDING_POSE;
  world.nextCandidPhotoAt = world.now + SECONDS_BETWEEN_CANDID_PHOTOS + Math.random() * EXTRA_SECONDS_BETWEEN_CANDID_PHOTOS;
}

// Picks something on screen worth a picture when nothing dramatic is
// happening: a planet, a UFO or a comet. Returns undefined if there is nothing.
function pickSubject(world: World) {
  const candidates: Body[] = [];
  for (const planet of world.planets) {
    if (planet.isShown) {
      candidates.push(planet.body);
    }
  }
  for (const ufo of world.ufos) {
    if (ufo.launchIn <= 0) {
      candidates.push(ufo.body);
    }
  }
  for (const comet of world.comets) {
    if (comet.launchIn <= 0 && isFlying(comet)) {
      candidates.push(comet.body);
    }
  }
  const view = currentView(world);
  const onScreen = candidates.filter((body) => isNearView(body.x, body.y, view, 0));
  return onScreen[Math.floor(Math.random() * onScreen.length)];
}

// Fires the camera's flash: a starburst at the lens that shrinks away in four quick steps.
function fireFlash(avatar: AvatarParts) {
  avatar.flash.animate(
    [{ opacity: 1, transform: "scale(1.3)" }, { opacity: 0, transform: "scale(0.3)" }],
    { duration: 420, easing: "steps(4)" },
  );
}

// Turns his eyes toward the hole and sets his mood.
function watchTheHole(world: World, avatar: AvatarParts) {
  const gapX = world.hole.x - world.faceX;
  const gapY = world.hole.y - world.faceY;
  const distance = Math.hypot(gapX, gapY);

  const worryDistance = (world.isWorried ? WORRY_ENDS : WORRY_STARTS) + world.hole.radius * WORRY_PER_HOLE_RADIUS;
  const isWorried = distance < worryDistance;
  if (isWorried !== world.isWorried || !avatar.whole.dataset.holeMood) {
    world.isWorried = isWorried;
    // Avatar.module.css reads this to draw his worried face.
    avatar.whole.dataset.holeMood = isWorried ? "worried" : "watching";
  }

  // How far the pupils move: fully when the hole is far off, less as it comes very close.
  const gazeStrength = Math.min(1, distance / FULL_GAZE_DISTANCE);
  let lookAcross = Math.round(gapX / (distance || 1) * gazeStrength * GAZE_ACROSS);
  const lookDown = Math.round(gapY / (distance || 1) * gazeStrength * GAZE_DOWN);
  // While he is flipped to face right, so are his eyes: look the other way to make up for it.
  if (world.isFacingRight) {
    lookAcross = -lookAcross;
  }
  const gaze = `translate(${lookAcross} ${lookDown})`;
  if (gaze !== world.shownGaze) {
    for (const pupil of avatar.pupils) {
      pupil.setAttribute("transform", gaze);
    }
    world.shownGaze = gaze;
  }
}

// Runs every frame.
export function updateAvatar(world: World) {
  const avatar = world.avatar;
  if (!avatar) {
    return;
  }
  if (!canAutoShoot(world)) {
    // A resize can interrupt a desktop shot before the camera comes back down.
    if (world.lowerCameraAt !== Infinity) {
      poseAvatar(world, null, false, 0);
      world.flashAt = Infinity;
      world.lowerCameraAt = Infinity;
      for (const animation of avatar.flash.getAnimations()) {
        animation.cancel();
      }
    }
    watchTheHole(world, avatar);
    return;
  }
  // Time for a photo of something passing by?
  if (world.now >= world.nextCandidPhotoAt) {
    const subject = pickSubject(world);
    if (subject) {
      takePhoto(world, subject.x, subject.y);
    } else {
      world.nextCandidPhotoAt = world.now + SECONDS_BEFORE_LOOKING_AGAIN;
    }
  }
  if (world.now >= world.flashAt) {
    fireFlash(avatar);
    world.flashAt = Infinity;
  }
  if (world.now >= world.lowerCameraAt) {
    poseAvatar(world, null, false, 0);
    world.lowerCameraAt = Infinity;
  }
  watchTheHole(world, avatar);
}

// Puts him back to normal: facing front, camera level, no mood. Used when the animation pauses or stops.
export function restAvatar(world: World) {
  if (!world.avatar) {
    return;
  }
  poseAvatar(world, null, false, 0);
  delete world.avatar.whole.dataset.holeMood;
  world.isWorried = false;
}
