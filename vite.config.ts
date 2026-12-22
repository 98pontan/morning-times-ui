import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
// Set at image build time by CI from the git tag (vX.Y.Z -> X.Y.Z) or commit (sha-xxxxxxx).
// package.json's version is not used: the git tag is the only place a release version is set.
const version = process.env.MORNING_TIMES_VERSION || "0.0.0-dev";

// In development, /api and /healthz are proxied to the backend (run it with `python main.py` in morning-times).
// In production, nginx does the same (see nginx/default.conf.template).
const backend = process.env.BACKEND_URL ?? "http://localhost:8080";

export default defineConfig({
  plugins: [react()],
  define: { __UI_VERSION__: JSON.stringify(version) },
  server: {
    port: 5173,
    proxy: { "/api": backend, "/healthz": backend },
  },
  test: {
    environment: "jsdom",
    globals: true,
    setupFiles: ["src/test/setup.ts"],
  },
});
