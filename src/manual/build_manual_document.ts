import { readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { join } from "node:path";
import { transformWithOxc } from "vite";

import { render_manual_markdown } from "./render_manual_markdown";

export const manual_markdown_relative_path = "documentation/Otis_Manual.md";
export const manual_document_file_name = "Otis_Manual.html";
export const manual_markdown_file_name = "Otis_Manual.md";

const manual_source_folder = "src/manual";

interface Inlined_font_face {
  readonly family: string;
  readonly weight: 400 | 700;
  readonly style: "normal" | "italic";
  readonly relative_path: string;
}

// The document inlines only the faces it sets, so it stays one self-contained file.
const inlined_font_faces: readonly Inlined_font_face[] = [
  { family: "Atkinson Hyperlegible", weight: 400, style: "normal", relative_path: "assets/fonts/Atkinson_Hyperlegible/woff2/AtkinsonHyperlegible-Regular.woff2" },
  { family: "Atkinson Hyperlegible", weight: 700, style: "normal", relative_path: "assets/fonts/Atkinson_Hyperlegible/woff2/AtkinsonHyperlegible-Bold.woff2" },
  { family: "Atkinson Hyperlegible", weight: 400, style: "italic", relative_path: "assets/fonts/Atkinson_Hyperlegible/woff2/AtkinsonHyperlegible-Italic.woff2" },
  { family: "Atkinson Hyperlegible", weight: 700, style: "italic", relative_path: "assets/fonts/Atkinson_Hyperlegible/woff2/AtkinsonHyperlegible-BoldItalic.woff2" },
  { family: "Fira Code", weight: 400, style: "normal", relative_path: "assets/fonts/Fira_Code/woff2/FiraCode-Regular.woff2" },
];

// The icon is inlined for the same reason the fonts are: a manual saved and opened on its own still carries it.
// The sources are the built favicons rather than the icon originals, so the document gets the same opaque artwork the app serves.
const inlined_favicon_sizes: readonly number[] = [16, 32];

export async function build_manual_document(project_root: string): Promise<string> {
  const resolve_package_file = createRequire(join(project_root, "package.json")).resolve;
  const [markdown_source, theme_tokens_css, tocbot_css, manual_css, tocbot_script, page_script_source, chevron_icon] =
    await Promise.all([
      readFile(join(project_root, manual_markdown_relative_path), "utf8"),
      readFile(join(project_root, "src/styles/theme_tokens.css"), "utf8"),
      readFile(resolve_package_file("tocbot/dist/tocbot.css"), "utf8"),
      readFile(join(project_root, manual_source_folder, "manual.css"), "utf8"),
      readFile(resolve_package_file("tocbot/dist/tocbot.min.js"), "utf8"),
      readFile(join(project_root, manual_source_folder, "manual_page_script.ts"), "utf8"),
      readFile(join(project_root, "assets/icons/chevron_down.svg"), "utf8"),
    ]);
  const font_face_rules = await build_font_face_rules(project_root);
  const favicon_link_tags = await build_favicon_link_tags(project_root);
  const page_script = await transformWithOxc(page_script_source, "manual_page_script.ts", {
    lang: "ts",
    sourceType: "script",
  });
  const manual = render_manual_markdown(markdown_source);

  return [
    "<!doctype html>",
    '<html lang="en-US">',
    "<head>",
    '<meta charset="utf-8" />',
    '<meta name="viewport" content="width=device-width, initial-scale=1" />',
    ...favicon_link_tags,
    `<title>${escape_html(manual.title)}</title>`,
    `<style>\n${font_face_rules}\n${theme_tokens_css}\n${tocbot_css}\n${manual_css}</style>`,
    `<script>\n${tocbot_script}\n</script>`,
    `<script>\n${page_script.code}</script>`,
    "</head>",
    "<body>",
    '<div class="manual-layout">',
    '<nav class="manual-navigation">',
    `<button type="button" class="manual-navigation-toggle">${chevron_icon.trim()}<span>Contents</span></button>`,
    '<div class="manual-toc"></div>',
    "</nav>",
    '<article class="manual-article">',
    manual.body_html,
    "</article>",
    "</div>",
    "</body>",
    "</html>",
    "",
  ].join("\n");
}

async function build_font_face_rules(project_root: string): Promise<string> {
  const rules = await Promise.all(
    inlined_font_faces.map(async (face) => {
      const encoded = (await readFile(join(project_root, face.relative_path))).toString("base64");
      return (
        `@font-face { font-family: "${face.family}"; font-style: ${face.style}; font-weight: ${face.weight}; ` +
        `font-display: swap; src: url("data:font/woff2;base64,${encoded}") format("woff2"); }`
      );
    }),
  );
  return rules.join("\n");
}

async function build_favicon_link_tags(project_root: string): Promise<string[]> {
  return Promise.all(
    inlined_favicon_sizes.map(async (size) => {
      const favicon_path = join(project_root, "public", `favicon_${size}x${size}.png`);
      const encoded = (await readFile(favicon_path)).toString("base64");
      return `<link rel="icon" type="image/png" sizes="${size}x${size}" href="data:image/png;base64,${encoded}" />`;
    }),
  );
}

function escape_html(text: string): string {
  return text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}
