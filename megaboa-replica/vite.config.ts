import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      "/api": "http://127.0.0.1:5174",
    },
  },
  build: {
    rollupOptions: {
      output: {
        // src/i18n.ts eagerly globs every locale JSON, which otherwise lands
        // in the entry chunk and pushes it past the 500 kB warning line.
        // Splitting it into its own chunk keeps the entry lean; the files are
        // still fetched up-front via modulepreload, so startup timing is
        // unchanged (both locales load in parallel either way).
        manualChunks(id: string) {
          if (id.replace(/\\/g, "/").includes("/src/locales/")) return "locales";
        },
      },
    },
  },
});
