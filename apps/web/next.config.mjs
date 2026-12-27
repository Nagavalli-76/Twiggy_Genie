import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const repoRoot = resolve(__dirname, "../..");

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  outputFileTracingRoot: repoRoot,
  outputFileTracingIncludes: {
    "/api/**": ["../../data/challenge/twiggy_genie_v1/**/*"],
    "/mcp": ["../../data/challenge/twiggy_genie_v1/**/*"],
  },
};

export default nextConfig;
