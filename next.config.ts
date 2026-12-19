import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactCompiler: true,
  experimental: {
    // Reuse a page you opened in the last 30 seconds instead of waiting on the server again.
    // Every server action revalidates the layout, so your own changes still show at once.
    staleTimes: { dynamic: 30 },
  },
  // PGlite ships a WASM build of Postgres that has to load from node_modules at runtime.
  serverExternalPackages: ["@electric-sql/pglite"],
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
