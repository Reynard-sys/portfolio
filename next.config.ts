import path from "node:path";
import type { NextConfig } from "next";
import { PHASE_DEVELOPMENT_SERVER } from "next/constants";

export default function nextConfig(phase: string): NextConfig {
  return {
    reactStrictMode: true,
    poweredByHeader: false,
    compress: true,
    // Both pages live on the landing page now
    redirects: async () => [
      { source: "/projects", destination: "/#gl-projects", permanent: false },
      { source: "/play", destination: "/#gl-arcade", permanent: false },
    ],
    outputFileTracingRoot: path.join(__dirname),
    distDir: phase === PHASE_DEVELOPMENT_SERVER ? ".next-dev" : ".next",
    images: {
      formats: ["image/avif", "image/webp"],
    },
    experimental: {
      optimizePackageImports: ["lucide-react", "three", "gsap"],
    },
  };
}
