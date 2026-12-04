import localFont from "next/font/local";
import { SiteChrome } from "@/components/SiteChrome/SiteChrome";

// Reading fonts, loaded only on blog pages: a serif for articles (Source Serif 4)
// and a monospace for code (JetBrains Mono). Each file holds a range of weights.
const sourceSerif = localFont({
  src: [
    { path: "../../fonts/source-serif-4.woff2", weight: "300 700", style: "normal" },
    { path: "../../fonts/source-serif-4-italic.woff2", weight: "300 700", style: "italic" },
  ],
  variable: "--font-serif",
  display: "swap",
});

const jetbrainsMono = localFont({
  src: "../../fonts/jetbrains-mono.woff2",
  weight: "400 500",
  variable: "--font-mono",
  display: "swap",
  preload: false,
});

// Wraps every blog page: the reading fonts, and the same page frame (sky,
// space animation, top strip, ground) as the rest of the site.
export default function BlogLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className={`${sourceSerif.variable} ${jetbrainsMono.variable}`}>
      <SiteChrome showFooterLinks={true}>{children}</SiteChrome>
    </div>
  );
}
