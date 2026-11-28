import type { ReactNode } from "react";
import { SpaceSimulation } from "@/components/SpaceSimulation/SpaceSimulation";
import { Moonscape } from "@/components/Moonscape/Moonscape";
import { Nav } from "@/components/Nav/Nav";
import { Scene } from "@/components/Scene/Scene";
import { Sky } from "@/components/Sky/Sky";

// What every page except the home page is wrapped in: the sky, the simulation, the nav and the footer.
export function SiteChrome({ children }: { children: ReactNode }) {
  return (
    <Scene>
      <Sky />
      <SpaceSimulation />
      <Nav />
      {children}
      <Moonscape links />
    </Scene>
  );
}
