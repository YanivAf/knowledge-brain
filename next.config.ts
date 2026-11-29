import type { NextConfig } from "next";

const mode = process.env.KNOWLEDGE_BRAIN_MODE;
const separateDevBuild = process.env.NODE_ENV !== "production" && (mode === "admin" || mode === "customer");

const nextConfig: NextConfig = {
  distDir: separateDevBuild ? `.next-${mode}` : ".next",
  serverExternalPackages: ["better-sqlite3", "pino", "thread-stream"],
  webpack: (config, { dev }) => {
    if (dev) {
      config.watchOptions = {
        ...config.watchOptions,
        ignored: ["**/node_modules/**", "**/.git/**", "**/.next/**", "**/.next-*/**", "**/data/**"],
      };
    }
    return config;
  },
};

export default nextConfig;
