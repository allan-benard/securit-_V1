// Vite config (dev proxy /api → API).
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [react()],
  build: {
    assetsInlineLimit: 0,
  },
  server: {
    port: 3000,
    proxy: { "/api": "http://localhost:4000" },
  },
});
