import path from "node:path";
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  outputFileTracingRoot: path.join(__dirname),
  async redirects() {
    return [
      {
        source: "/mockups",
        destination: "/",
        permanent: true,
      },
      {
        source: "/mockups/:path*",
        destination: "/",
        permanent: true,
      },
    ];
  },
};

export default nextConfig;
