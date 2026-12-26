import type { Metadata, Viewport } from "next";
import {
  Bricolage_Grotesque,
  Dela_Gothic_One,
  JetBrains_Mono,
  Plus_Jakarta_Sans,
} from "next/font/google";
import Script from "next/script";
import { ThemeProvider } from "@/components/ThemeProvider";
import "./globals.css";

const bricolage = Bricolage_Grotesque({
  subsets: ["latin"],
  variable: "--font-bricolage",
  display: "swap",
});

const jakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-jakarta",
  display: "swap",
});

const jetbrains = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-jetbrains",
  display: "swap",
});

const dela = Dela_Gothic_One({
  subsets: ["latin"],
  weight: ["400"],
  variable: "--font-dela",
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: "Reynard John Rabanal | Full-Stack & AI Engineer",
    template: "%s | Reynard John Rabanal",
  },
  description:
    "Portfolio of Reynard John B. Rabanal — BSIT President's Lister at PUP Manila, GDG PUP Frontend Developer, and full-stack/AI/Web3 builder shipping SnappyStrip, DeskAtlas, Aniverse Nexus, and GlassFit.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  interactiveWidget: "resizes-content",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#fcfbf8" },
    { media: "(prefers-color-scheme: dark)", color: "#08050e" },
  ],
};

const themeInitScript = `
(() => {
  try {
    const saved = localStorage.getItem('onepiece-portfolio-theme');
    const mode = saved === 'blackbeard' ? 'blackbeard' : 'gear5';
    document.documentElement.dataset.theme = mode;
    document.documentElement.style.colorScheme = mode === 'blackbeard' ? 'dark' : 'light';
    // If the scripts never arrive, the page must not stay behind the loading screen.
    setTimeout(() => {
      if (!('introLive' in document.documentElement.dataset)) document.documentElement.dataset.introSeen = '';
    }, 15000);
  } catch {}
})();
`;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      data-theme="gear5"
      data-scroll-behavior="smooth"
      suppressHydrationWarning
      className={`${bricolage.variable} ${jakarta.variable} ${jetbrains.variable} ${dela.variable}`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
        <noscript>
          <style>{"[data-site-intro]{display:none}body{overflow:auto!important}"}</style>
        </noscript>
      </head>
      <body className="antialiased min-h-screen">
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:top-4 focus:left-4 focus:z-50 focus:rounded-xl focus:bg-accent focus:px-4 focus:py-2.5 focus:text-sm focus:font-semibold focus:text-on-accent"
        >
          Skip to main content
        </a>
        <ThemeProvider>{children}</ThemeProvider>

        {/* Active Sakuga VFX single-file custom elements: button & tooltip hydrate early; input & toast wait until idle */}
        <Script src="/sakuga/button.js" strategy="afterInteractive" />
        <Script src="/sakuga/tooltip.js" strategy="afterInteractive" />
        <Script src="/sakuga/input.js" strategy="lazyOnload" />
        <Script src="/sakuga/toast.js" strategy="lazyOnload" />
      </body>
    </html>
  );
}
