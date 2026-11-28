import { DistantPlanet } from "@/components/DistantPlanet/DistantPlanet";
import { Hero } from "@/components/Hero/Hero";
import { HeroSky } from "@/components/HeroSky/HeroSky";
import { MoonPhase } from "@/components/MoonPhase/MoonPhase";
import { Moonscape } from "@/components/Moonscape/Moonscape";
import { Nav } from "@/components/Nav/Nav";
import { PlanetSpot } from "@/components/PlanetSpot/PlanetSpot";
import { RecentPosts } from "@/components/RecentPosts/RecentPosts";
import { Scene } from "@/components/Scene/Scene";
import { Sky } from "@/components/Sky/Sky";
import { SpaceSimulation } from "@/components/SpaceSimulation/SpaceSimulation";
import { planetMaps } from "@/lib/pixel-planets";

export default function Home() {
  return (
    <Scene>
      {/* Start downloading the planet pictures straight away. */}
      {Object.values(planetMaps).map((src) => <link key={src} rel="preload" as="image" href={src} />)}
      <Sky />
      <SpaceSimulation />
      <Nav />

      <HeroSky>
        {/* Where each planet starts. After the page loads, SpaceSimulation moves them with gravity. */}
        <MoonPhase />
        <DistantPlanet />
        <PlanetSpot kind="gold" style={{ top: "18%", left: "2%" }} />
        <PlanetSpot kind="jade" style={{ top: "26%", right: "1%" }} />
        <PlanetSpot kind="moon" style={{ top: "62%", right: "20%" }} />
        <PlanetSpot kind="ocean" style={{ bottom: "7%", right: "2%" }} />
        <main>
          <Hero />
          <RecentPosts />
        </main>
      </HeroSky>
      <Moonscape />
    </Scene>
  );
}
