import path from "node:path";
import type { NextConfig } from "next";

const config: NextConfig = {
  // The same files are served on the web and packed into the APK
  output: "export",
  trailingSlash: true,
  reactStrictMode: true,
  devIndicators: false,
  images: { unoptimized: true },
  outputFileTracingRoot: path.join(__dirname, "../.."),
  turbopack: { root: path.join(__dirname, "../..") },
  // Previews import the portfolio's own components
  experimental: { externalDir: true },
};
export default config;
