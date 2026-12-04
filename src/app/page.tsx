import type { Metadata } from "next";
import { HeroSky } from "@/components/HeroSky/HeroSky";
import { Intro } from "@/components/Intro/Intro";
import { PixelPlanet } from "@/components/PixelPlanet/PixelPlanet";
import { RecentPosts } from "@/components/RecentPosts/RecentPosts";
import { SiteChrome } from "@/components/SiteChrome/SiteChrome";
import { planetMaps } from "@/lib/pixel-planets";
import { OG_IMAGE, SITE_DESCRIPTION, SITE_NAME } from "@/lib/site";
import styles from "./page.module.css";

const HOME_TITLE = `${SITE_NAME} — Full Stack Software Engineer`;

export const metadata: Metadata = {
  title: { absolute: HOME_TITLE },
  description: SITE_DESCRIPTION,
  alternates: { canonical: "/" },
  openGraph: {
    type: "website",
    url: "/",
    siteName: SITE_NAME,
    title: HOME_TITLE,
    description: SITE_DESCRIPTION,
    images: [OG_IMAGE],
  },
  twitter: {
    card: "summary_large_image",
    title: HOME_TITLE,
    description: SITE_DESCRIPTION,
    images: [OG_IMAGE.url],
  },
};

// The home page, at /.
//
// SiteChrome supplies the sky, the black hole and the rest of the moving
// scene, the top strip and the ground. This file adds what only the home page
// has: the constellations, six planets, the introduction and the blog box.
export default function Home() {
  return (
    <SiteChrome showFooterLinks={false}>
      {/* Prefetch background planet textures at low priority so fonts and the
          hero avatar get full bandwidth on initial paint. */}
      {Object.values(planetMaps).map((pictureAddress) => (
        <link key={pictureAddress} rel="prefetch" as="image" href={pictureAddress} />
      ))}

      <HeroSky>
        {/* Where each planet starts, and how big it is: see page.module.css.
            Once the page has loaded, SpaceSimulation moves the planets with
            gravity. These boxes stay put; only the planet inside each one moves. */}
        <div className={`${styles.planetStart} ${styles.smallMoon}`}><PixelPlanet kind="moon" /></div>
        <div className={`${styles.planetStart} ${styles.volcanic}`}><PixelPlanet kind="volcanic" /></div>
        <div className={`${styles.planetStart} ${styles.gold}`}><PixelPlanet kind="gold" /></div>
        <div className={`${styles.planetStart} ${styles.jade}`}><PixelPlanet kind="jade" /></div>
        <div className={`${styles.planetStart} ${styles.moon}`}><PixelPlanet kind="moon" /></div>
        <div className={`${styles.planetStart} ${styles.ocean}`}><PixelPlanet kind="ocean" /></div>

        <main className={styles.main}>
          <Intro />
          <RecentPosts />
        </main>
      </HeroSky>
    </SiteChrome>
  );
}
