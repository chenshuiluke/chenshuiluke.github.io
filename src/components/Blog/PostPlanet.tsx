import { PixelPlanet } from "@/components/PixelPlanet/PixelPlanet";
import type { PlanetKind } from "@/lib/pixel-planets";

const KINDS: PlanetKind[] = ["ocean", "jade", "volcanic", "moon"];

// Every post has a planet of its own. Which world it is and how its colours
// are shifted both come from the post's slug, so a post always gets the same one.
export function PostPlanet({ slug }: { slug: string }) {
  let number = 7;
  for (const letter of slug) number = (number * 31 + letter.charCodeAt(0)) >>> 0;
  const kind = KINDS[number % KINDS.length];
  const hueShift = (number >>> 4) % 12 * 30;
  return (
    <span style={{ display: "block", filter: `hue-rotate(${hueShift}deg)` }}>
      <PixelPlanet kind={kind} fixed />
    </span>
  );
}
