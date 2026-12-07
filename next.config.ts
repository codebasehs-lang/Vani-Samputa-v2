import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  reactCompiler: true,
  async redirects() {
    // Standalone talks now live in each language's "One Day Lectures" playlist.
    return [{ source: "/lectures", destination: "/audio", permanent: true }];
  },
};

export default nextConfig;
