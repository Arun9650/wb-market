import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Native/server-only deps: keep them external to the webpack bundle.
  serverExternalPackages: ["pg", "@prisma/client", "@resvg/resvg-js"],
};

export default nextConfig;
