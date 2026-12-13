import type { NextConfig } from "next";

// Hosts other than localhost that may load the dev server (e.g. a phone on
// your network), comma-separated. See .env.example.
const devOrigins = (process.env.GS_DEV_ORIGINS ?? "")
  .split(",")
  .map((s) => s.trim())
  .filter(Boolean);

const nextConfig: NextConfig = {
  allowedDevOrigins: devOrigins,
  poweredByHeader: false,
};

export default nextConfig;
