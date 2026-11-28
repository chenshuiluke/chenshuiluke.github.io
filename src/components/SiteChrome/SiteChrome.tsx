import type { ReactNode } from "react";
import { SpaceSimulation } from "@/components/SpaceSimulation/SpaceSimulation";
import { Moonscape } from "@/components/Moonscape/Moonscape";
import { Nav } from "@/components/Nav/Nav";
import { Scene } from "@/components/Scene/Scene";
import { Sky } from "@/components/Sky/Sky";

// The frame every page sits in. From back to front:
//
//   Sky               the nebula clouds and stars
//   SpaceSimulation   the black hole, comets, UFOs, and whatever moves the planets and text
//   Nav               the strip at the top
//   children          the page's own content
//   Moonscape         the ground at the bottom
//
// `showFooterLinks` puts Contact / GitHub / RSS links on the ground. The home
// page leaves them off, because it already has a Contact button.
export function SiteChrome({ children, showFooterLinks }: { children: ReactNode; showFooterLinks: boolean }) {
  return (
    <Scene>
      <Sky />
      <SpaceSimulation />
      <Nav />
      {children}
      <Moonscape showLinks={showFooterLinks} />
    </Scene>
  );
}
