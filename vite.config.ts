import { defineConfig } from "vitest/config";

// Vite is the dev server / bundler and Vitest the test runner; both read this one file
// (see planning/technology.md and planning/testing_strategy.md). The deterministic
// Vitest layer runs in a jsdom environment so browser APIs like localStorage exist.
export default defineConfig({
  test: {
    environment: "jsdom",
    globals: true,
  },
});
