import path from "node:path";
import type { NextConfig } from "next";
import { PHASE_DEVELOPMENT_SERVER } from "next/constants";

export default function nextConfig(phase: string): NextConfig {
  return {
    reactStrictMode: true,
    poweredByHeader: false,
    compress: true,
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
