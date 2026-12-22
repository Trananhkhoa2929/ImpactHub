import type { NextConfig } from "next";

const configuredApi = process.env.IMPACTHUB_API_URL;
if (process.env.VERCEL === '1') {
  let url: URL;
  try { url = new URL(configuredApi || ''); } catch { throw new Error('Set IMPACTHUB_API_URL to the HTTPS backend origin.'); }
  if (url.protocol !== 'https:' || url.username || url.password || url.pathname !== '/' || url.search || url.hash) {
    throw new Error('IMPACTHUB_API_URL must be an HTTPS origin (no path or credentials).');
  }
}
const apiOrigin = (configuredApi || 'http://127.0.0.1:3002').replace(/\/$/, '');
const nextConfig: NextConfig = {
  images: { remotePatterns: [{ protocol: 'https', hostname: 'res.cloudinary.com' }] },
  devIndicators: false,
  distDir: process.env.IMPACTHUB_NEXT_DIST_DIR || '.next',
  experimental: {
    instantInsights: { validationLevel: "manual-warning" },
    requestInsights: false,
  },
  async rewrites(){return [{source:'/api/:path*',destination:apiOrigin+'/api/:path*'}];},
  cacheComponents: true,
  partialPrefetching: true,
};

export default nextConfig;
