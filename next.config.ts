import type { NextConfig } from "next";

const mode = process.env.KNOWLEDGE_BRAIN_MODE;
const separateDevBuild = process.env.NODE_ENV !== "production" && (mode === "admin" || mode === "customer");

const nextConfig: NextConfig = {
  distDir: separateDevBuild ? `.next-${mode}` : ".next",
  serverExternalPackages: ["better-sqlite3", "pino", "thread-stream"],
};

export default nextConfig;
