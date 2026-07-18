import { defineConfig } from "vitest/config";
import { resolve } from "path";
import { readdirSync } from "fs";
import { session_log_dev_plugin } from "./src/dev/session_log_dev_plugin";

const lab_directory = resolve(__dirname, "src/dev/lab");
const lab_inputs = Object.fromEntries(
  readdirSync(lab_directory, { recursive: true })
    .filter((entry) => entry.toString().endsWith(".html"))
    .map((entry) => {
      const relative_path = entry.toString().replace(/\\/g, "/");
      const name = relative_path.replace(/\.html$/, "").replace(/\//g, "_");
      return [name, resolve(lab_directory, relative_path)];
    }),
);

export default defineConfig({
  base: "./",
  plugins: [session_log_dev_plugin(resolve(__dirname, "logs"))],
  resolve: {
    alias: {
      "@src": resolve(__dirname, "src"),
    },
  },
  build: {
    rollupOptions: {
      input: {
        main: resolve(__dirname, "index.html"),
        thinking_visuals_gallery: resolve(__dirname, "src/dev/thinking_visuals_gallery.html"),
        fractal_clouds_probe: resolve(__dirname, "src/dev/fractal_clouds_probe.html"),
        ...lab_inputs,
      },
    },
  },
  test: {
    environment: "jsdom",
    globals: true,
    include: ["tests/**/*.test.ts"],
    setupFiles: ["tests/setup.ts"],
  },
});
