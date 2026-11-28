import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
    // The Anchor client references Node's `fs` in a code path the browser never runs.
    resolveAlias: {
      fs: { browser: "./lib/empty.ts" },
    },
  },
};

export default nextConfig;
