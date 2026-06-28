// The self-hosted fonts, registered at startup. They live verbatim in public/fonts/ (kept there with
// their licenses), so their URLs must be built from import.meta.env.BASE_URL — exactly like the
// visual-representation images (see visual_representation_scene_image.ts) — to survive a subpath
// deployment, since a CSS @font-face url() cannot read the base. So rather than hard-code paths in
// app.css we inject one <style> of @font-face rules with base-aware URLs. These families are the
// always-available ones listed in bundled_font_families (font_catalog.ts).

interface Bundled_face {
  readonly family: string;
  readonly weight: 400 | 700;
  readonly style: "normal" | "italic";
  // Path under public/fonts/ (woff2).
  readonly file: string;
}

export const bundled_faces: readonly Bundled_face[] = [
  { family: "Atkinson Hyperlegible", weight: 400, style: "normal", file: "Atkinson_Hyperlegible/woff2/AtkinsonHyperlegible-Regular.woff2" },
  { family: "Atkinson Hyperlegible", weight: 700, style: "normal", file: "Atkinson_Hyperlegible/woff2/AtkinsonHyperlegible-Bold.woff2" },
  { family: "Atkinson Hyperlegible", weight: 400, style: "italic", file: "Atkinson_Hyperlegible/woff2/AtkinsonHyperlegible-Italic.woff2" },
  { family: "Atkinson Hyperlegible", weight: 700, style: "italic", file: "Atkinson_Hyperlegible/woff2/AtkinsonHyperlegible-BoldItalic.woff2" },

  { family: "Fira Code", weight: 400, style: "normal", file: "Fira_Code/woff2/FiraCode-Regular.woff2" },
  { family: "Fira Code", weight: 700, style: "normal", file: "Fira_Code/woff2/FiraCode-Bold.woff2" },

  { family: "DejaVu Serif", weight: 400, style: "normal", file: "DejaVu/woff2/DejaVuSerif.woff2" },
  { family: "DejaVu Serif", weight: 700, style: "normal", file: "DejaVu/woff2/DejaVuSerif-Bold.woff2" },
  { family: "DejaVu Serif", weight: 400, style: "italic", file: "DejaVu/woff2/DejaVuSerif-Italic.woff2" },
  { family: "DejaVu Serif", weight: 700, style: "italic", file: "DejaVu/woff2/DejaVuSerif-BoldItalic.woff2" },

  { family: "DejaVu Sans", weight: 400, style: "normal", file: "DejaVu/woff2/DejaVuSans.woff2" },
  { family: "DejaVu Sans", weight: 700, style: "normal", file: "DejaVu/woff2/DejaVuSans-Bold.woff2" },
  { family: "DejaVu Sans", weight: 400, style: "italic", file: "DejaVu/woff2/DejaVuSans-Oblique.woff2" },
  { family: "DejaVu Sans", weight: 700, style: "italic", file: "DejaVu/woff2/DejaVuSans-BoldOblique.woff2" },

  { family: "DejaVu Sans Mono", weight: 400, style: "normal", file: "DejaVu/woff2/DejaVuSansMono.woff2" },
  { family: "DejaVu Sans Mono", weight: 700, style: "normal", file: "DejaVu/woff2/DejaVuSansMono-Bold.woff2" },
  { family: "DejaVu Sans Mono", weight: 400, style: "italic", file: "DejaVu/woff2/DejaVuSansMono-Oblique.woff2" },
  { family: "DejaVu Sans Mono", weight: 700, style: "italic", file: "DejaVu/woff2/DejaVuSansMono-BoldOblique.woff2" },
];

export function register_bundled_fonts(): void {
  const base = import.meta.env.BASE_URL;
  const rules = bundled_faces
    .map(
      (face) =>
        `@font-face { font-family: "${face.family}"; font-style: ${face.style}; font-weight: ${face.weight}; ` +
        `font-display: swap; src: url("${base}fonts/${face.file}") format("woff2"); }`,
    )
    .join("\n");
  const style = document.createElement("style");
  style.dataset.bundledFonts = "";
  style.textContent = rules;
  document.head.append(style);
}
