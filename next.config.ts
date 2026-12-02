import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  poweredByHeader: false,
  serverExternalPackages: [
    "firebase-admin",
    "jwks-rsa",
    "jose",
    "unpdf",
    "mammoth",
  ],
};

export default nextConfig;
