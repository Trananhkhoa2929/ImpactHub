import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  async rewrites(){return [{source:'/api/:path*',destination:(process.env.IMPACTHUB_API_URL||'http://127.0.0.1:3002')+'/api/:path*'}];},
  cacheComponents: true,
  partialPrefetching: true,
};

export default nextConfig;
