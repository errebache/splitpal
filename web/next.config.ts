import type { NextConfig } from 'next';
import { withTamagui } from '@tamagui/next-plugin';

const apiUrl = process.env.NEXT_PUBLIC_API_URL || process.env.API_URL || 'http://localhost:4000';

const nextConfig: NextConfig = {
  env: {
    API_URL: apiUrl,
    NEXT_PUBLIC_API_URL: apiUrl,
  },
  turbopack: {},
  async rewrites() {
    return [
      { source: '/api/auth/:path*', destination: '/api/auth/:path*' },
      { source: '/api/:path*', destination: `${apiUrl}/api/:path*` },
    ];
  },
};

export default withTamagui({
  config: './tamagui.config.ts',
  components: ['tamagui'],
  appDir: true,
})(nextConfig);
