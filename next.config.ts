import type { NextConfig } from 'next';

const config: NextConfig = {
  serverExternalPackages: ['@electric-sql/pglite'],
  devIndicators: false,
  turbopack: { root: import.meta.dirname },
};

export default config;
