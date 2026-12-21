import type { NextConfig } from "next";

/** The page lives inside the Afik Hanahal site, under this address. */
const base = "/Isaacson-Medical-Center-Hod-HaSharon";

const nextConfig: NextConfig = {
  output: "export",
  basePath: base,
  trailingSlash: true,
  env: { NEXT_PUBLIC_BASE: base },
  images: { loader: "custom", loaderFile: "./src/lib/image-loader.ts", deviceSizes: [828, 1280, 1920], imageSizes: [320] },
  // the styles travel inside the page: one round trip less before the first paint
  experimental: { inlineCss: true },
  turbopack: { rules: { "*.css": { loaders: ["@tailwindcss/turbopack"], as: "*.css" } } },
};

export default nextConfig;
