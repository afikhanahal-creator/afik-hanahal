import type { NextConfig } from "next";

/** The page lives inside the Afik Hanahal site, under this address. */
const base = "/605-Havatzelet-HaSharon-Netanya";

const nextConfig: NextConfig = {
  output: "export",
  basePath: base,
  trailingSlash: true,
  env: { NEXT_PUBLIC_BASE: base },
  images: { loader: "custom", loaderFile: "./src/lib/image-loader.ts", deviceSizes: [828, 1920], imageSizes: [320] },
  turbopack: { rules: { "*.css": { loaders: ["@tailwindcss/turbopack"], as: "*.css" } } },
};

export default nextConfig;
