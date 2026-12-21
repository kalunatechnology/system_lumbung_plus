import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  poweredByHeader: false,
  compress: true,
  async redirects() {
    return [
      // 1. Host Redirection to Canonical WWW Domain
      {
        source: "/:path*",
        has: [
          {
            type: "host",
            value: "lumbungplus.com",
          },
        ],
        destination: "https://www.lumbungplus.com/:path*",
        permanent: true,
      },
      // 2. Canonical Sitelinks Route Alias Redirections (Permanent 308)
      {
        source: "/about",
        destination: "/tentang-kami",
        permanent: true,
      },
      {
        source: "/about-us",
        destination: "/tentang-kami",
        permanent: true,
      },
      {
        source: "/tentang",
        destination: "/tentang-kami",
        permanent: true,
      },
      {
        source: "/ecosystem",
        destination: "/ekosistem",
        permanent: true,
      },
      {
        source: "/features",
        destination: "/fitur",
        permanent: true,
      },
      {
        source: "/fitur-platform",
        destination: "/fitur",
        permanent: true,
      },
      {
        source: "/organization",
        destination: "/manajemen-organisasi",
        permanent: true,
      },
      {
        source: "/organization-management",
        destination: "/manajemen-organisasi",
        permanent: true,
      },
      {
        source: "/field-operations",
        destination: "/operasi-lapangan",
        permanent: true,
      },
      {
        source: "/digital-integration",
        destination: "/integrasi-digital",
        permanent: true,
      },
      {
        source: "/contact",
        destination: "/kontak",
        permanent: true,
      },
      {
        source: "/contact-us",
        destination: "/kontak",
        permanent: true,
      },
    ];
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
        ],
      },
      {
        source: "/api/:path*",
        headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }],
      },
      {
        source: "/images/:path*",
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=86400, stale-while-revalidate=604800",
          },
        ],
      },
      {
        source: "/:file(favicon.*|icon.*|apple-icon.*|apple-touch-icon.*)",
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=604800, stale-while-revalidate=86400",
          },
        ],
      },
    ];
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
