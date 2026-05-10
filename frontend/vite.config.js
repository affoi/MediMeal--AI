import { dirname, resolve } from "path";
import { fileURLToPath } from "url";

const __dirname = dirname(fileURLToPath(import.meta.url));

import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig } from "vite";

// Production / App Engine single-URL: build outputs to backend/static/
const outDir = resolve(__dirname, "../backend/static");

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  // Single-origin deploy — assets load from /
  base: "/",
  build: {
    outDir,
    emptyOutDir: true,
    sourcemap: false,
    assetsDir: "assets",
  },
  server: {
    proxy: {
      // Forward /api unchanged — FastAPI serves these under /api
      "/api": {
        target: "http://127.0.0.1:8000",
        changeOrigin: true,
      },
    },
  },
});
