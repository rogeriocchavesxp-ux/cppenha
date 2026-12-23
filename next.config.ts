import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  async redirects() {
    return [
      { source: '/login', destination: '/', permanent: false },
      { source: '/secretaria/despesas', destination: '/admin/financeiro/despesas', permanent: false },
    ];
  },
};

export default nextConfig;
