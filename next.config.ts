import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  poweredByHeader: false,
  reactStrictMode: true,
  rewrites: async () => [
    {
      source: "/ai-voice-realism-blueprint",
      destination: "/ai-voice-realism-blueprint/index.html",
    },
    {
      source: "/ai-voice-realism-blueprint/preview",
      destination: "/ai-voice-realism-blueprint/index.html",
    },
  ],
  outputFileTracingIncludes: {
    "/api/downloads/whatsapp-guide": ["./products/*.pdf"],
  },
  headers: async () => [
    {
      source: "/(.*)",
      headers: [
        { key: "X-Content-Type-Options", value: "nosniff" },
        { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
      ],
    },
  ],
};

export default nextConfig;
