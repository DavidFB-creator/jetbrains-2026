import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  // lib/exercises reads its folder at runtime with a dynamic path (marked turbopackIgnore),
  // so the content JSON is listed here to keep it in the server output.
  outputFileTracingIncludes: {
    "/api/**": ["./lib/exercises/data/*.json"],
    "/alumno": ["./lib/exercises/data/*.json"],
    "/profesor": ["./lib/exercises/data/*.json"],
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
