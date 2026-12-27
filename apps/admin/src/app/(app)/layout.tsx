import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { appFonts } from "~/lib/fonts";
import "./app.css";

export const metadata: Metadata = { title: "Portfolio admin", robots: { index: false, follow: false } };
export const viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover" };

export default function AppLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={appFonts} suppressHydrationWarning>
      <body>{children}</body>
    </html>
  );
}
