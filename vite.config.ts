import path from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

const root = fileURLToPath(new URL(".", import.meta.url));

export default defineConfig({
  base: process.env.PAGES_BASE_PATH || "/",
  plugins: [react()],
  build: {
    // three.js (about 590 kB) is a chunk of its own: the homepage's 3D world
    // asks for it after the first paint, the LAI islands near their section.
    // Every chunk on the initial page load stays far below this.
    chunkSizeWarningLimit: 700,
    rollupOptions: {
      input: {
        home: path.join(root, "index.html"),
        tools: path.join(root, "tools/index.html"),
        lastMile: path.join(root, "last-mile/index.html"),
        card: path.join(root, "card/index.html"),
      },
    },
  },
});
