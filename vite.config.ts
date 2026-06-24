import { defineConfig } from "vitest/config";
import { resolve } from "path";

// Vite is the dev server / bundler and Vitest the test runner; both read this one file
// (see planning/technology.md and planning/testing_strategy.md). The deterministic
// Vitest layer runs in a jsdom environment so browser APIs like localStorage exist.
export default defineConfig({
  resolve: {
    alias: {
      "@src": resolve(__dirname, "src"),
    },
  },
  test: {
    environment: "jsdom",
    globals: true,
    include: ["tests/**/*.test.ts"],
  },
});
