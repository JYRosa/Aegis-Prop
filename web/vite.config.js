import path from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, repoRoot, "");
  const apiProxy = env.VITE_API_PROXY || "http://localhost:4000";
  const aiProxy = env.VITE_AI_PROXY || "http://localhost:8000";

  return {
    plugins: [react()],
    envDir: repoRoot,
    server: {
      host: true,
      allowedHosts: ["aegisprop-ai.com"],
      port: 5173,
      proxy: {
        "/api/ai": {
          target: aiProxy,
          changeOrigin: true,
        },
        "/uploads": {
          target: apiProxy,
          changeOrigin: true,
        },
        "/api": {
          target: apiProxy,
          changeOrigin: true,
        },
      },
    },
  };
});
