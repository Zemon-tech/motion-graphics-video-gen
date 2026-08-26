import type { NextConfig } from "next"

const nextConfig: NextConfig = {
  transpilePackages: ["@workspace/ui", "@workspace/remotion", "@workspace/db"],
}

export default nextConfig
