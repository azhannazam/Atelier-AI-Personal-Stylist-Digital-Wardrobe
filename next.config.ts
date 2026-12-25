import path from "node:path";
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // The shared copy (npm run build:shared / start:shared) builds into its own folder, so running
  // `npm run build` or the e2e tests never swaps files under the live shared server.
  ...(process.env.NEXT_DIST_DIR ? { distDir: process.env.NEXT_DIST_DIR } : {}),
  // sharp is a native module; keep it server-side only.
  serverExternalPackages: ["sharp"],
  poweredByHeader: false,
  // A stray package-lock.json in the home folder would otherwise be picked as the workspace root.
  turbopack: { root: path.resolve(__dirname) },
  experimental: {
    serverActions: { bodySizeLimit: "12mb" },
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Permissions-Policy", value: "camera=(self), geolocation=(self), microphone=()" },
        ],
      },
    ];
  },
};

export default nextConfig;
