import type { NextConfig } from 'next'

// The backend /api/v1 is forwarded to. Read when `next dev` / `next build` starts: rewrites are fixed at build time.
const BACKEND_URL = (process.env.BACKEND_URL || 'http://127.0.0.1:8020').trim().replace(/\/+$/, '')

const nextConfig: NextConfig = {
  async rewrites() {
    return [{ source: '/api/v1/:path*', destination: `${BACKEND_URL}/api/v1/:path*` }]
  },
  experimental: {
    // Vite's proxy allowed an hour; Next's default is 30 s, and project uploads store the file in Supabase Storage
    // before answering.
    proxyTimeout: 3_600_000,
    // Next's default is 10 MB and a longer body is silently cut; quick compare sends two files of up to 50 MB.
    proxyClientMaxBodySize: '128mb',
  },
  // Keeps the dev screen identical (the mock badge sits bottom-right).
  devIndicators: false,
}

export default nextConfig
