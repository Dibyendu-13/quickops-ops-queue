import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  distDir: process.env.QUICKOPS_E2E === "1" ? ".next/e2e" : ".next",
  devIndicators: process.env.QUICKOPS_E2E === "1" ? false : undefined,
  cacheComponents: true,
  partialPrefetching: true,
};

export default nextConfig;
