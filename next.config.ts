import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  agentRules: false,
  poweredByHeader: false,
  logging: { incomingRequests: { ignore: [/^\/auth\/confirm(?:\?|$)/, /^\/\?.*(?:code|token_hash)=/] } },
  async headers() {
    return [{
      source: "/:path*",
      headers: [
        {key:"Content-Security-Policy",value:"frame-ancestors 'none'; base-uri 'self'; object-src 'none'"},
        {key:"X-Frame-Options",value:"DENY"},
        {key:"X-Content-Type-Options",value:"nosniff"},
        {key:"Referrer-Policy",value:"no-referrer"},
        {key:"Permissions-Policy",value:"camera=(), microphone=(), geolocation=()"},
      ],
    }];
  },
  ...(process.env.FINPILOT_PREVIEW === "1" ? { distDir: ".next-preview" } : {}),
};

export default nextConfig;
