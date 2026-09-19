import { readFile } from "node:fs/promises";
import { join } from "node:path";
import type { Plugin } from "vite";

import {
  build_manual_document,
  manual_document_file_name,
  manual_markdown_file_name,
  manual_markdown_relative_path,
} from "./build_manual_document";

// The manual keeps a fixed file name beside index.html, so it is built as one self-contained document that Vite copies into the build untouched: a stale copy in a browser cache is then at worst the previous manual, never a page whose hashed assets are gone. The dev server renders it afresh on every request. The markdown source ships beside the document under its own fixed name, so the manual is also readable as plain text.
export function manual_page_plugin(project_root: string): Plugin {
  const manual_markdown_path = join(project_root, manual_markdown_relative_path);
  const manual_source_folder = join(project_root, "src", "manual");

  return {
    name: "otis-manual-page",
    configureServer(server) {
      server.middlewares.use((request, response, next) => {
        const path = request.url?.split("?")[0];
        if (path === `/${manual_document_file_name}`) {
          build_manual_document(project_root)
            .then((document) => {
              response.setHeader("Content-Type", "text/html; charset=utf-8");
              response.end(document);
            })
            .catch(next);
          return;
        }
        if (path === `/${manual_markdown_file_name}`) {
          readFile(manual_markdown_path, "utf8")
            .then((markdown) => {
              response.setHeader("Content-Type", "text/markdown; charset=utf-8");
              response.end(markdown);
            })
            .catch(next);
          return;
        }
        next();
      });

      server.watcher.on("change", (changed_path) => {
        if (changed_path === manual_markdown_path || changed_path.startsWith(manual_source_folder)) {
          server.ws.send({ type: "full-reload", path: `/${manual_document_file_name}` });
        }
      });
    },
    async generateBundle() {
      this.emitFile({
        type: "asset",
        fileName: manual_document_file_name,
        source: await build_manual_document(project_root),
      });
      this.emitFile({
        type: "asset",
        fileName: manual_markdown_file_name,
        source: await readFile(manual_markdown_path, "utf8"),
      });
    },
  };
}
