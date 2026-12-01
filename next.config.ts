import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Almost every page reads the session (cart, account, admin), so we use the
  // classic dynamic rendering model instead of Cache Components.
  cacheComponents: false,
  images: {
    // Uploads are compressed to WebP in the browser before upload, so we skip
    // runtime optimisation (not available on Cloudflare Workers by default).
    unoptimized: true,
  },
  experimental: {
    serverActions: { bodySizeLimit: "4mb" },
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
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

import { initOpenNextCloudflareForDev } from "@opennextjs/cloudflare";
initOpenNextCloudflareForDev();
