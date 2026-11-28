import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  cacheComponents: true,
  // Hide the dev-only "N" button (it covers the word count). Errors still show.
  devIndicators: false,
  // Size the build worker pool by free memory, not CPU count, so builds
  // don't exhaust RAM on machines running other dev servers.
  experimental: { memoryBasedWorkersCount: true },
  partialPrefetching: true,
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
