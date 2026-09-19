// Each face is imported by name so the build ships exactly the faces this list declares, and a file the asset
// tree does not hold fails the typecheck. Vite emits every one as a content-hashed asset, so a replaced face
// arrives under a new URL that no browser can satisfy from its cache; the URL carries the deploy base already.
import atkinson_hyperlegible_regular from "../../assets/fonts/Atkinson_Hyperlegible/woff2/AtkinsonHyperlegible-Regular.woff2?url";
import atkinson_hyperlegible_bold from "../../assets/fonts/Atkinson_Hyperlegible/woff2/AtkinsonHyperlegible-Bold.woff2?url";
import atkinson_hyperlegible_italic from "../../assets/fonts/Atkinson_Hyperlegible/woff2/AtkinsonHyperlegible-Italic.woff2?url";
import atkinson_hyperlegible_bold_italic from "../../assets/fonts/Atkinson_Hyperlegible/woff2/AtkinsonHyperlegible-BoldItalic.woff2?url";

import fira_code_regular from "../../assets/fonts/Fira_Code/woff2/FiraCode-Regular.woff2?url";
import fira_code_bold from "../../assets/fonts/Fira_Code/woff2/FiraCode-Bold.woff2?url";

import dejavu_serif_regular from "../../assets/fonts/DejaVu/woff2/DejaVuSerif.woff2?url";
import dejavu_serif_bold from "../../assets/fonts/DejaVu/woff2/DejaVuSerif-Bold.woff2?url";
import dejavu_serif_italic from "../../assets/fonts/DejaVu/woff2/DejaVuSerif-Italic.woff2?url";
import dejavu_serif_bold_italic from "../../assets/fonts/DejaVu/woff2/DejaVuSerif-BoldItalic.woff2?url";

import dejavu_sans_regular from "../../assets/fonts/DejaVu/woff2/DejaVuSans.woff2?url";
import dejavu_sans_bold from "../../assets/fonts/DejaVu/woff2/DejaVuSans-Bold.woff2?url";
import dejavu_sans_oblique from "../../assets/fonts/DejaVu/woff2/DejaVuSans-Oblique.woff2?url";
import dejavu_sans_bold_oblique from "../../assets/fonts/DejaVu/woff2/DejaVuSans-BoldOblique.woff2?url";

import dejavu_sans_mono_regular from "../../assets/fonts/DejaVu/woff2/DejaVuSansMono.woff2?url";
import dejavu_sans_mono_bold from "../../assets/fonts/DejaVu/woff2/DejaVuSansMono-Bold.woff2?url";
import dejavu_sans_mono_oblique from "../../assets/fonts/DejaVu/woff2/DejaVuSansMono-Oblique.woff2?url";
import dejavu_sans_mono_bold_oblique from "../../assets/fonts/DejaVu/woff2/DejaVuSansMono-BoldOblique.woff2?url";

import noto_color_emoji from "../../assets/fonts/Noto_Color_Emoji/woff2/Noto-COLRv1.woff2?url";

export interface Font_face_selector {
  readonly family: string;
  readonly weight: 400 | 700;
  readonly style: "normal" | "italic";
}

interface Bundled_face extends Font_face_selector {
  readonly url: string;
}

export const bundled_faces: readonly Bundled_face[] = [
  { family: "Atkinson Hyperlegible", weight: 400, style: "normal", url: atkinson_hyperlegible_regular },
  { family: "Atkinson Hyperlegible", weight: 700, style: "normal", url: atkinson_hyperlegible_bold },
  { family: "Atkinson Hyperlegible", weight: 400, style: "italic", url: atkinson_hyperlegible_italic },
  { family: "Atkinson Hyperlegible", weight: 700, style: "italic", url: atkinson_hyperlegible_bold_italic },

  { family: "Fira Code", weight: 400, style: "normal", url: fira_code_regular },
  { family: "Fira Code", weight: 700, style: "normal", url: fira_code_bold },

  { family: "DejaVu Serif", weight: 400, style: "normal", url: dejavu_serif_regular },
  { family: "DejaVu Serif", weight: 700, style: "normal", url: dejavu_serif_bold },
  { family: "DejaVu Serif", weight: 400, style: "italic", url: dejavu_serif_italic },
  { family: "DejaVu Serif", weight: 700, style: "italic", url: dejavu_serif_bold_italic },

  { family: "DejaVu Sans", weight: 400, style: "normal", url: dejavu_sans_regular },
  { family: "DejaVu Sans", weight: 700, style: "normal", url: dejavu_sans_bold },
  { family: "DejaVu Sans", weight: 400, style: "italic", url: dejavu_sans_oblique },
  { family: "DejaVu Sans", weight: 700, style: "italic", url: dejavu_sans_bold_oblique },

  { family: "DejaVu Sans Mono", weight: 400, style: "normal", url: dejavu_sans_mono_regular },
  { family: "DejaVu Sans Mono", weight: 700, style: "normal", url: dejavu_sans_mono_bold },
  { family: "DejaVu Sans Mono", weight: 400, style: "italic", url: dejavu_sans_mono_oblique },
  { family: "DejaVu Sans Mono", weight: 700, style: "italic", url: dejavu_sans_mono_bold_oblique },

  { family: "Noto Color Emoji", weight: 400, style: "normal", url: noto_color_emoji },
];

const bundled_face_rules = bundled_faces
  .map(
    (face) =>
      `@font-face { font-family: "${face.family}"; font-style: ${face.style}; font-weight: ${face.weight}; ` +
      `font-display: swap; src: url("${face.url}") format("woff2"); }`,
  )
  .join("\n");

export function register_bundled_fonts(): void {
  const style = document.createElement("style");
  style.dataset.bundledFonts = "";
  style.textContent = bundled_face_rules;
  document.head.append(style);
}
