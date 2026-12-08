import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // A live, per-user dashboard: every page renders fresh from the DB, so Cache Components is off.
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  experimental: { serverActions: { bodySizeLimit: "25mb" } },
};

export default nextConfig;
