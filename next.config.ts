import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  ...(process.env.NODE_ENV !== 'production'
    ? { allowedDevOrigins: ['127.0.0.1', 'localhost'] }
    : {}),
};

export default nextConfig;
