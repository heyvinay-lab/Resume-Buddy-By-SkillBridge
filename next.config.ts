import { networkInterfaces } from "node:os";
import type { NextConfig } from "next";

const isDev = process.env.NODE_ENV !== "production";

function resolveLocalIpv4Addresses(): string[] {
  const ips = new Set<string>();
  try {
    for (const entries of Object.values(networkInterfaces())) {
      for (const entry of entries ?? []) {
        if (entry.family === "IPv4" && !entry.internal && entry.address) {
          ips.add(entry.address);
        }
      }
    }
  } catch {
    // Best-effort network enumeration for local LAN dev access.
  }
  return [...ips];
}

const localLanIps = isDev ? resolveLocalIpv4Addresses() : [];
const devConnectOrigins = isDev
  ? [
      "ws://localhost:*",
      "ws://127.0.0.1:*",
      "http://localhost:*",
      "http://127.0.0.1:*",
      ...localLanIps.flatMap((ip) => [`ws://${ip}:*`, `http://${ip}:*`]),
    ].join(" ")
  : "";

const cspDirectives = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ""} https://apis.google.com https://accounts.google.com https://www.gstatic.com`,
  "style-src 'self' 'unsafe-inline' https://accounts.google.com",
  "img-src 'self' data: blob: https:",
  "font-src 'self' data:",
  `connect-src 'self' https://*.googleapis.com https://*.firebaseio.com https://accounts.google.com https://identitytoolkit.googleapis.com https://securetoken.googleapis.com https://api.groq.com wss://*.firebaseio.com${devConnectOrigins ? ` ${devConnectOrigins}` : ""}`,
  "frame-src 'self' https://accounts.google.com https://*.firebaseapp.com https://*.google.com",
  "form-action 'self'",
  "base-uri 'self'",
  "object-src 'none'",
  "frame-ancestors 'none'",
].join("; ");

const nextConfig: NextConfig = {
  poweredByHeader: false,
  agentRules: false,
  allowedDevOrigins: [
    "127.0.0.1",
    "localhost",
    "10.*.*.*",
    "192.168.*.*",
    ...localLanIps,
  ],
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
          ...(process.env.NODE_ENV === "production"
            ? [
                {
                  key: "Strict-Transport-Security",
                  value: "max-age=63072000; includeSubDomains; preload",
                },
              ]
            : []),
          { key: "Cross-Origin-Opener-Policy", value: "same-origin-allow-popups" },
          { key: "Content-Security-Policy", value: cspDirectives },
        ],
      },
      {
        source: "/r/:path*",
        headers: [
          { key: "Cache-Control", value: "private, no-store, max-age=0" },
          { key: "Referrer-Policy", value: "no-referrer" },
        ],
      },
    ];
  },
  serverExternalPackages: [
    "firebase-admin",
    "jwks-rsa",
    "jose",
    "unpdf",
    "mammoth",
  ],
};

export default nextConfig;
