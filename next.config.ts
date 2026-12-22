import type { NextConfig } from "next";
import { PHASE_DEVELOPMENT_SERVER } from "next/constants";

const nextConfig = (phase: string): NextConfig => ({
  // Development and production generate different server chunks.
  distDir: phase === PHASE_DEVELOPMENT_SERVER ? ".next-dev" : ".next",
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
    {
      source: "/ai-voice-realism-blueprint-south-africa",
      destination: "/ai-voice-realism-blueprint-south-africa/index.html",
    },
    {
      source: "/ai-voice-realism-blueprint-south-africa/preview",
      destination: "/ai-voice-realism-blueprint-south-africa/index.html",
    },
  ],
  outputFileTracingIncludes: {
    "/ai-voice-realism-blueprint/checkout": ["./products/blueprint/blueprint.zip.enc"],
    "/api/blueprint": ["./products/blueprint/blueprint.zip.enc"],
    "/api/blueprint/download": ["./products/blueprint/blueprint.zip.enc"],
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
});

export default nextConfig;
