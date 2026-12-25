import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  experimental: { serverActions: { bodySizeLimit: '5mb' } },
  async redirects() {
    return [
      { source: '/login', destination: '/', permanent: false },
      { source: '/secretaria/despesas', destination: '/admin/financeiro/despesas', permanent: false },
    ];
  },
};

export default nextConfig;
