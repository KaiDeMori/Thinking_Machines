import { defineConfig } from "vitest/config";
import { resolve } from "path";

export default defineConfig({
  base: "./",
  resolve: {
    alias: {
      "@src": resolve(__dirname, "src"),
    },
  },
  build: {
    rollupOptions: {
      input: {
        main: resolve(__dirname, "index.html"),
        clouds_in_the_sky_enhanced: resolve(
          __dirname,
          "src/dev/lab/clouds_in_the_sky_enhanced.html",
        ),
      },
    },
  },
  test: {
    environment: "jsdom",
    globals: true,
    include: ["tests/**/*.test.ts"],
  },
});
