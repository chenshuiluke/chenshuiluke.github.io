import type { BlackHole } from "./black-hole";

// Where the avatar's pupils look (x, y in the avatar SVG's units) and how it feels.
// Once worried it stays worried until the hole is a little further away.
export function avatarReaction(hole: BlackHole, faceX: number, faceY: number, wasWorried = false) {
  const dx = hole.x - faceX, dy = hole.y - faceY;
  const distance = Math.hypot(dx, dy);
  const reach = Math.min(1, distance / 100);
  const danger = (wasWorried ? 160 : 125) + hole.radius * 1.5;
  return {
    x: Math.round(dx / (distance || 1) * reach * 18),
    y: Math.round(dy / (distance || 1) * reach * 12),
    mood: distance < danger ? "worried" : "watching",
  };
}
