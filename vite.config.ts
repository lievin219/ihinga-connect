import { defineConfig } from "vitest/config";
import { loadEnv, type Plugin, type ProxyOptions } from "vite";
import react from "@vitejs/plugin-react";

/** Tells you in the terminal when the backend is not running, instead of leaving you with failed requests. */
function checkApi(target: string): Plugin {
  const check = async (log: (message: string) => void) => {
    try {
      const response = await fetch(new URL("/api/health", target), { signal: AbortSignal.timeout(2000) });
      if (response.ok) log(`  \x1b[32m✓\x1b[0m Ihinga API reachable at ${target}`);
      else log(`  \x1b[33m!\x1b[0m Ihinga API at ${target} answered ${response.status}. Check the backend terminal.`);
    } catch {
      log(
        `  \x1b[33m!\x1b[0m Ihinga API not reachable at ${target}.\n`
        + "    Start it in another terminal:  cd ../backend && npm run dev\n"
        + "    (or set VITE_DEV_API_TARGET in .env if it runs elsewhere)",
      );
    }
  };
  return {
    name: "ihinga-check-api",
    configureServer(server) {
      server.httpServer?.once("listening", () => void check((message) => server.config.logger.info(message)));
    },
    configurePreviewServer(server) {
      server.httpServer?.once("listening", () => void check((message) => server.config.logger.info(message)));
    },
  };
}

/**
 * Proxies a path to the API. If the API is down, the app gets a clear 503 message it can show,
 * instead of a bare proxy error.
 */
function apiProxy(target: string): ProxyOptions {
  return {
    target,
    configure(proxy) {
      // Typed by hand: the project has no Node type definitions, and only these members are used.
      type Response = { headersSent?: boolean; writeHead?: (status: number, headers: Record<string, string>) => void; end: (body: string) => void };
      const emitter = proxy as unknown as { on(event: "error", listener: (error: Error, request: unknown, response: Response) => void): void };
      emitter.on("error", (_error, _request, response) => {
        if (!response.writeHead || response.headersSent) return;
        response.writeHead(503, { "Content-Type": "application/json" });
        response.end(JSON.stringify({ error: `The Ihinga API is not running (expected at ${target}). Start the backend and try again.` }));
      });
    },
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, ".", "VITE_");
  const apiTarget = env.VITE_DEV_API_TARGET || "http://localhost:3000";
  // The API runs separately; proxying avoids CORS setup. Uploaded photos are served by the API too.
  const proxy = { "/api": apiProxy(apiTarget), "/uploads": apiProxy(apiTarget) };
  return {
    plugins: [react(), checkApi(apiTarget)],
    // If 5173 is taken (another project), Vite moves to the next free port and prints it.
    server: { port: 5173, proxy },
    // `npm run preview` serves the production build; it needs the same proxy to reach the API.
    preview: { port: 4173, proxy },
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
