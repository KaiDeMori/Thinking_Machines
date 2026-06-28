import { defineConfig } from "vitest/config";
import { resolve } from "path";

// Vite is the dev server / bundler and Vitest the test runner; both read this one file
// (see planning/technology.md and planning/testing_strategy.md). The deterministic
// Vitest layer runs in a jsdom environment so browser APIs like localStorage exist.
export default defineConfig({
  // The production build is served from a subfolder, not the domain root, so
  // emitted asset URLs must be prefixed with that path. See .vscode/sftp.json
  // (remotePath) and the deployment target https://peopleoftheprompt.org/Thinking_Machines/.
  base: "/Thinking_Machines/",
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
