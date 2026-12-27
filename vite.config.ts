import { defineConfig } from "vitest/config";
import { loadEnv } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, ".", "VITE_");
  return {
    plugins: [react()],
    server: {
      port: 5173,
      // In development the API runs separately; proxying avoids CORS setup.
      proxy: { "/api": env.VITE_DEV_API_TARGET || "http://localhost:3000" },
    },
    test: {
      environment: "jsdom",
      globals: true,
      setupFiles: ["./test/setup.ts"],
      // Few workers keep runs reliable on small machines.
      maxWorkers: 2,
      testTimeout: 15000,
    },
  };
});
