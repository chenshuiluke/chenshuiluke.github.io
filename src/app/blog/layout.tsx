import { JetBrains_Mono, Source_Serif_4 } from "next/font/google";
import { SiteChrome } from "@/components/SiteChrome/SiteChrome";

// Reading fonts, loaded only on blog pages: a serif for articles and a monospace for code.
const serif = Source_Serif_4({
  subsets: ["latin"],
  weight: ["300", "400", "500", "600", "700"],
  style: ["normal", "italic"],
  variable: "--font-serif",
  display: "swap",
});

const mono = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["400", "500"],
  variable: "--font-mono",
  display: "swap",
});

export default function BlogLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className={`${serif.variable} ${mono.variable}`}>
      <SiteChrome>{children}</SiteChrome>
    </div>
  );
}
