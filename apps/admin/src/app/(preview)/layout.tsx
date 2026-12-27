import type { ReactNode } from "react";
import { previewFonts } from "~/lib/fonts";
import "./preview.css";

export const metadata = { title: "Preview", robots: { index: false } };

export default function PreviewLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" data-theme="gear5" className={previewFonts} suppressHydrationWarning>
      <body className="antialiased min-h-screen">{children}</body>
    </html>
  );
}
