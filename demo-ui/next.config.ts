import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  distDir: process.env.IMPACTHUB_DIST_DIR || ".next",
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  async rewrites() {
    return [{source:"/api/:path*",destination:(process.env.IMPACTHUB_API_URL||"http://127.0.0.1:4000")+"/api/:path*"}];
  },
};

export default nextConfig;
