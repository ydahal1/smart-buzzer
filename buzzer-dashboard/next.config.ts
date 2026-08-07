import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // loudness launches a bundled Windows helper executable at runtime, so it
  // must retain its real node_modules path instead of being server-bundled.
  serverExternalPackages: ["loudness"],
};

export default nextConfig;
