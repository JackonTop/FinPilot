import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  agentRules: false,
  logging: { incomingRequests: { ignore: [/^\/auth\/confirm(?:\?|$)/, /^\/\?.*(?:code|token_hash)=/] } },
  ...(process.env.FINPILOT_PREVIEW === "1" ? { distDir: ".next-preview" } : {}),
};

export default nextConfig;
