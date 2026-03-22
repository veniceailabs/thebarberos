import type { NextConfig } from "next";
import path from "path";

const nextConfig: NextConfig = {
  turbopack: {
    // Avoid root auto-detection issues when other lockfiles exist above this repo.
    root: path.join(__dirname),
  },
};

export default nextConfig;
