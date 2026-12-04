import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import {
  AUTHOR_BIO,
  GITHUB_URL,
  OG_IMAGE,
  SITE_DESCRIPTION,
  SITE_NAME,
  SITE_URL,
} from "@/lib/site";
import "./globals.css";

// Only the critical above-the-fold fonts every page uses. The blog's reading
// fonts (Source Serif 4 and JetBrains Mono) load only inside /blog/layout.tsx
// so the home page never downloads unused reading font files.
// The pixel font (Jersey 25) comes in one weight, so pixel text is never bold.
const pixel = localFont({
  src: "../fonts/jersey-25.woff2",
  weight: "400",
  variable: "--font-pixel",
  display: "swap",
  preload: true,
});

// One variable file holding weights 400 to 900.
const nunito = localFont({
  src: "../fonts/nunito.woff2",
  weight: "400 900",
  variable: "--font-nunito",
  display: "swap",
  preload: true,
});

// Runs before the first paint so a saved cosmos theme ("observatory", "aurora",
// "supernova", or "eclipse") applies immediately with zero colour flash on load.
const COSMOS_INIT_SCRIPT = `(function(){try{var saved=localStorage.getItem("cosmos-theme");if(saved==="observatory"||saved==="aurora"||saved==="supernova"||saved==="eclipse"){document.documentElement.dataset.cosmos=saved;}}catch(error){}})();`;

// Structured data for search engines describing the site and its author.
const SITE_JSON_LD = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "WebSite",
      "@id": `${SITE_URL}/#website`,
      url: SITE_URL,
      name: SITE_NAME,
      description: SITE_DESCRIPTION,
      inLanguage: "en-US",
      publisher: { "@id": `${SITE_URL}/#person` },
    },
    {
      "@type": "Person",
      "@id": `${SITE_URL}/#person`,
      name: SITE_NAME,
      url: SITE_URL,
      jobTitle: "Full Stack Software Engineer",
      description: AUTHOR_BIO,
      image: `${SITE_URL}/luke-avatar.webp`,
      sameAs: [GITHUB_URL],
      homeLocation: {
        "@type": "Place",
        name: "Kingston, Jamaica",
      },
    },
  ],
};

// What browsers, search engines and shared links are told about every page.
// A page can add to or replace any of this with a `metadata` of its own.
export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  // A page titled "Blog" shows in the browser tab as "Blog — Luke Chen Shui".
  title: { default: SITE_NAME, template: `%s — ${SITE_NAME}` },
  description: SITE_DESCRIPTION,
  keywords: [
    "Luke Chen Shui",
    "Full Stack Software Engineer",
    "Jamaica",
    "Web Development",
    "Next.js",
    "TypeScript",
    "Pixel Art",
    "Software Engineering Blog",
    "Photography",
    "Fragrance",
    "Games",
    "Anime",
  ],
  authors: [{ name: SITE_NAME, url: SITE_URL }],
  creator: SITE_NAME,
  publisher: SITE_NAME,
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-image-preview": "large",
      "max-snippet": -1,
      "max-video-preview": -1,
    },
  },
  // Where feed readers can find new posts. velite.config.ts writes /rss.xml each time the site is built.
  alternates: { types: { "application/rss+xml": `${SITE_URL}/rss.xml` } },
  openGraph: {
    type: "website",
    locale: "en_US",
    siteName: SITE_NAME,
    title: SITE_NAME,
    description: SITE_DESCRIPTION,
    url: SITE_URL,
    images: [OG_IMAGE],
  },
  twitter: {
    card: "summary_large_image",
    title: SITE_NAME,
    description: SITE_DESCRIPTION,
    images: [OG_IMAGE.url],
  },
  icons: {
    icon: [
      { url: "/avatar-head-32.png", sizes: "32x32", type: "image/png" },
      { url: "/avatar-head-192.png", sizes: "192x192", type: "image/png" },
    ],
    apple: { url: "/avatar-head-180.png", sizes: "180x180", type: "image/png" },
  },
};

// The colour phones tint their own bars with while showing the site. It is
// the page's default background colour: keep it the same as --space in globals.css.
export const viewport: Viewport = { themeColor: "#070d19" };

// Wraps every page of the site. The two font variables are put on <html> so
// that any CSS can use them, as var(--font-nunito) and var(--font-pixel).
export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="en"
      data-cosmos="observatory"
      suppressHydrationWarning
      className={`${nunito.variable} ${pixel.variable}`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: COSMOS_INIT_SCRIPT }} />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(SITE_JSON_LD) }}
        />
      </head>
      <body>{children}</body>
    </html>
  );
}
