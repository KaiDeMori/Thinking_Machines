import { defineConfig } from "vitest/config";
import { resolve } from "path";
import { readdirSync } from "fs";
import { file_log_dev_plugin } from "./src/dev/file_log_dev_plugin";
import { manual_page_plugin } from "./src/manual/manual_page_plugin";
import { otis_server_version_plugin } from "./src/otis_version/otis_server_version_plugin";
import { site_metadata_plugin } from "./src/site_metadata/site_metadata_plugin";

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
  plugins: [
    file_log_dev_plugin(resolve(__dirname, "logs")),
    manual_page_plugin(__dirname),
    site_metadata_plugin(),
    otis_server_version_plugin(__dirname),
  ],
  resolve: {
    alias: {
      "@src": resolve(__dirname, "src"),
    },
  },
  server: {
    watch: {
      ignored: ["**/chrome_user_profile/**", "**/archive/**"],
    },
  },
  build: {
    rollupOptions: {
      input: {
        main: resolve(__dirname, "index.html"),
        pagemark_tab: resolve(__dirname, "pagemark_tab.html"),
        thinking_visuals_gallery: resolve(__dirname, "src/dev/thinking_visuals_gallery.html"),
        controls_gallery: resolve(__dirname, "src/dev/controls_gallery.html"),
        conversation_mockup: resolve(__dirname, "src/dev/conversation_mockup.html"),
        page_selector_mockup: resolve(__dirname, "src/dev/page_selector_mockup.html"),
        pagemark_tab_mockup: resolve(__dirname, "src/dev/pagemark_tab_mockup.html"),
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
    // The default "forks" pool has a race condition in this Vitest version that intermittently
    // throws "Cannot read properties of undefined (reading 'config')" across every suite at once.
    pool: "threads",
  },
});
