import { resolve } from "path";
import { defineConfig } from "vitest/config";
import project_config from "../vite.config";

/**
 * Vitest serves as the runner only: it gives the app's code jsdom, Vite's transforms and the project's test setup.
 * The project's include reaches only the tests, so this config keeps the project's setup and runs the generator alone.
 */
export default defineConfig({
  ...project_config,
  root: resolve(__dirname, ".."),
  test: {
    ...project_config.test,
    include: ["test_data_generation/generate_test_backup.test.ts"],
  },
});
