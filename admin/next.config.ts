import type { NextConfig } from 'next';
import path from 'node:path';

const nextConfig: NextConfig = {
  reactStrictMode: true,
  devIndicators: false,
  transpilePackages: ['antd', '@ant-design/icons'],
  turbopack: { root: path.join(__dirname) },
};

export default nextConfig;
