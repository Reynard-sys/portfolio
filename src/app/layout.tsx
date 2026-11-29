import type { Metadata } from "next";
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
  weight: ["700", "800"],
  variable: "--font-bricolage",
  display: "swap",
});

const jakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-jakarta",
  display: "swap",
});

const jetbrains = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["500", "600"],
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
  title: "Reynard John Rabanal | Full-Stack & AI Engineer Portfolio",
  description:
    "Portfolio of Reynard John B. Rabanal — BSIT President's Lister at PUP Manila, GDG PUP Frontend Developer, and full-stack/AI/Web3 builder shipping SnappyStrip, DeskAtlas, Aniverse Nexus, and GlassFit.",
};

const themeInitScript = `
(() => {
  try {
    const saved = localStorage.getItem('onepiece-portfolio-theme');
    const mode = saved === 'blackbeard' ? 'blackbeard' : 'gear5';
    document.documentElement.dataset.theme = mode;
    document.documentElement.style.colorScheme = mode === 'blackbeard' ? 'dark' : 'light';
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
      suppressHydrationWarning
      className={`${bricolage.variable} ${jakarta.variable} ${jetbrains.variable} ${dela.variable}`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
      </head>
      <body className="antialiased min-h-screen">
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:top-4 focus:left-4 focus:z-50 focus:rounded-xl focus:bg-accent focus:px-4 focus:py-2.5 focus:text-sm focus:font-semibold focus:text-on-accent"
        >
          Skip to main content
        </a>
        <ThemeProvider>{children}</ThemeProvider>

        {/* Unmodified Sakuga VFX single-file custom elements */}
        <Script src="/sakuga/button.js" strategy="afterInteractive" />
        <Script src="/sakuga/toggle.js" strategy="afterInteractive" />
        <Script src="/sakuga/tabs.js" strategy="afterInteractive" />
        <Script src="/sakuga/input.js" strategy="afterInteractive" />
        <Script src="/sakuga/toast.js" strategy="afterInteractive" />
        <Script src="/sakuga/tooltip.js" strategy="afterInteractive" />
        <Script src="/sakuga/progress.js" strategy="afterInteractive" />
      </body>
    </html>
  );
}
