import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  output: "standalone",
  typedRoutes: false,
  async headers() {
    const isProd = process.env.NODE_ENV === "production";
    const scriptSrc = isProd
      ? "script-src 'self' 'unsafe-inline'"
      : "script-src 'self' 'unsafe-inline' 'unsafe-eval'";
    return [
      {
        source: "/:path*",
        headers: [
          {
            key: "Content-Security-Policy",
            value:
              `default-src 'self'; ${scriptSrc}; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com data:; img-src 'self' data: blob: https:; connect-src 'self'; worker-src 'self' blob:; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'`,
          },
          {
            key: "Strict-Transport-Security",
            value: "max-age=63072000; includeSubDomains",
          },
          {
            key: "X-Frame-Options",
            value: "DENY",
          },
          {
            key: "X-Content-Type-Options",
            value: "nosniff",
          },
          {
            key: "Referrer-Policy",
            value: "strict-origin-when-cross-origin",
          },
          {
            key: "Permissions-Policy",
            value: "camera=(), microphone=(), geolocation=()",
          },
        ],
      },
    ];
  },
  webpack: (config, { isServer }) => {
    if (isServer) return config;

    const splitChunks = config.optimization?.splitChunks;
    if (!splitChunks || typeof splitChunks !== "object") return config;

    const cacheGroups =
      splitChunks.cacheGroups && typeof splitChunks.cacheGroups === "object"
        ? splitChunks.cacheGroups
        : {};

    splitChunks.cacheGroups = {
      ...cacheGroups,
      threeVendor: {
        test: /[\\/]node_modules[\\/](three|@react-three)([\\/]|$)/,
        name: "three-vendor",
        chunks: "async",
        priority: 30,
        reuseExistingChunk: true,
      },
      plaza1963: {
        test: /[\\/]components[\\/]dealey-plaza[\\/]plaza-1963\.ts$/,
        name: "plaza-1963",
        chunks: "async",
        priority: 25,
        reuseExistingChunk: true,
      },
    };

    return config;
  },
};

export default nextConfig;
