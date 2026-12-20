import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  devIndicators: false,
  distDir: process.env.IMPACTHUB_NEXT_DIST_DIR || '.next',
  experimental: {
    instantInsights: { validationLevel: "manual-warning" },
    requestInsights: false,
  },
  async rewrites(){return [{source:'/api/:path*',destination:(process.env.IMPACTHUB_API_URL||'http://127.0.0.1:3002')+'/api/:path*'}];},
  cacheComponents: true,
  partialPrefetching: true,
};

export default nextConfig;
