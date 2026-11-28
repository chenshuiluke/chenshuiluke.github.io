import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { OG_IMAGE, SITE_DESCRIPTION, SITE_NAME, SITE_URL } from "@/lib/site";
import "./globals.css";

// Only the fonts every page uses. The blog's reading fonts load in its own layout.
// The font files live in src/fonts, so the build never has to download them.
// The pixel font (Jersey 25) comes in one weight, so pixel text is never bold.
const pixel = localFont({
  src: "../fonts/jersey-25.woff2",
  weight: "400",
  variable: "--font-pixel",
  display: "swap",
});

// One file holding every weight from 400 to 900.
const nunito = localFont({
  src: "../fonts/nunito.woff2",
  weight: "400 900",
  variable: "--font-nunito",
  display: "swap",
});

// What browsers, search engines and shared links are told about every page.
// A page can add to or replace any of this with a `metadata` of its own.
export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  // A page titled "Blog" shows in the browser tab as "Blog — Luke Chen Shui".
  title: { default: SITE_NAME, template: `%s — ${SITE_NAME}` },
  description: SITE_DESCRIPTION,
  // Where feed readers can find new posts. velite.config.ts writes /rss.xml each time the site is built.
  alternates: { types: { "application/rss+xml": "/rss.xml" } },
  openGraph: {
    type: "website",
    siteName: SITE_NAME,
    title: SITE_NAME,
    description: SITE_DESCRIPTION,
    url: "/",
    images: [OG_IMAGE],
  },
  twitter: { card: "summary_large_image" },
  icons: {
    icon: [
      { url: "/avatar-head-32.png", sizes: "32x32", type: "image/png" },
      { url: "/avatar-head-192.png", sizes: "192x192", type: "image/png" },
    ],
    apple: { url: "/avatar-head-180.png", sizes: "180x180", type: "image/png" },
  },
};

// The colour phones tint their own bars with while showing the site. It is
// the page's background colour: keep it the same as --space in globals.css.
export const viewport: Viewport = { themeColor: "#0d1826" };

// Wraps every page of the site. The two font variables are put on <html> so
// that any CSS can use them, as var(--font-nunito) and var(--font-pixel).
export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className={`${nunito.variable} ${pixel.variable}`}>
      <body>{children}</body>
    </html>
  );
}
