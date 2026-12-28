import { defineConfig } from "electron-vite";
import { resolve } from "node:path";
export default defineConfig({
  main: {
    build: {
      rollupOptions: {
        input: {
          index: resolve("src/main/index.ts"),
          worker: resolve("src/runtime/claude-code/worker.ts"),
        },
      },
    },
  },
  preload: {},
  renderer: {},
});
