import type { ReactNode } from "react";
import { Moonscape } from "@/components/Moonscape/Moonscape";
import { Nav } from "@/components/Nav/Nav";
import { Scene } from "@/components/Scene/Scene";
import { Sky } from "@/components/Sky/Sky";
import { SpaceSimulation } from "@/components/SpaceSimulation/SpaceSimulation";
import { CommandDeckLoader } from "./CommandDeckLoader";
import { ObservatoryAudio } from "./ObservatoryAudio";
import { ObservatoryHud } from "./ObservatoryHud";
import styles from "./SiteChrome.module.css";

// The frame every page sits in. From back to front:
//
//   Sky                the nebula clouds and stars
//   vignette           a subtle observatory edge vignette (z-index 1)
//   ObservatoryHud     ambient cursor starlight (z-index 1) and desktop HUD brackets (z-index 16)
//   SpaceSimulation    the black hole, comets, UFOs, and whatever moves the planets and text
//   Nav                the strip at the top
//   children           the page's own content
//   Moonscape          the ground at the bottom
//   CommandDeckLoader  lazy-loads the ⌘K Observatory Command Deck modal on first open
//   ObservatoryAudio   opt-in procedural Web Audio SFX listener (lazy-loads synth.ts)
//
// `showFooterLinks` puts Contact / GitHub / RSS links on the ground. The home
// page leaves them off, because it already has a Contact button.
export function SiteChrome({
  children,
  showFooterLinks,
}: {
  children: ReactNode;
  showFooterLinks: boolean;
}) {
  return (
    <Scene>
      <a href="#page-content" className={styles.skipLink}>
        Skip to content
      </a>
      <Sky />
      <div className={styles.vignette} aria-hidden="true" />
      <ObservatoryHud />
      <SpaceSimulation />
      <Nav />
      <div id="page-content" className={styles.content}>
        {children}
      </div>
      <Moonscape showLinks={showFooterLinks} />
      <CommandDeckLoader />
      <ObservatoryAudio />
    </Scene>
  );
}
